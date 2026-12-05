// Selling a variant takes stock by the variant's own recipe when it has one,
// else by the product's recipe (variants step 4).
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isLocal, stamp, tenantAdminClient } from "./hr/_db";
import { applySalesConsumption } from "@/lib/sales-stock";

let admin: SupabaseClient;
const ids = { ingredient: "", product: "", option: "", own: "", shared: "", entry: crypto.randomUUID() };
let profileId: string;

describe.skipIf(!isLocal)("sales stock by variant recipe", () => {
  beforeAll(async () => {
    admin = await tenantAdminClient();
    const { data: profile } = await admin.from("profiles").select("id").limit(1).single();
    profileId = profile!.id;

    const insert = async (table: string, row: Record<string, unknown>) => {
      const { data, error } = await admin.from(table).insert(row).select("id").single();
      if (error || !data) throw new Error(`insert ${table} failed: ${error?.message}`);
      return data.id as string;
    };
    ids.ingredient = await insert("items", { name: `Variant stock beans ${stamp}`, type: "ingredient", unit: "g", on_hand: 1000 });
    ids.product = await insert("items", { name: `Variant stock latte ${stamp}`, type: "product", unit: "pcs", sell_price: 30000 });
    ids.option = await insert("product_options", { product_id: ids.product, name: "Size", position: 0 });
    const large = await insert("product_option_values", { option_id: ids.option, name: "Large", position: 0 });
    const small = await insert("product_option_values", { option_id: ids.option, name: "Small", position: 1 });
    ids.own = await insert("product_variants", { product_id: ids.product, value_ids: [large] });
    ids.shared = await insert("product_variants", { product_id: ids.product, value_ids: [small] });

    // The product's recipe: 10 g a cup. Large has its own: 30 g a cup.
    const productRecipe = await insert("recipes", { name: `Variant stock latte ${stamp}`, product_id: ids.product, recipe_type: "product", yield_qty: 1 });
    await insert("recipe_items", { recipe_id: productRecipe, item_id: ids.ingredient, quantity: 10, unit: "g" });
    const largeRecipe = await insert("recipes", { name: `Variant stock latte - Large ${stamp}`, product_id: ids.product, variant_id: ids.own, recipe_type: "product", yield_qty: 1 });
    await insert("recipe_items", { recipe_id: largeRecipe, item_id: ids.ingredient, quantity: 30, unit: "g" });
  });

  afterAll(async () => {
    if (!admin) return;
    await admin.from("stock_ledger").delete().eq("ref_id", ids.entry);
    await admin.from("recipes").delete().eq("product_id", ids.product);
    if (ids.product) await admin.from("items").delete().eq("id", ids.product);
    if (ids.ingredient) await admin.from("items").delete().eq("id", ids.ingredient);
  });

  it("uses the variant's own recipe, and the product's for a variant without one", async () => {
    const res = await applySalesConsumption(admin, {
      entryId: ids.entry,
      profileId,
      note: "variant stock test",
      items: [
        { product_id: ids.product, variant_id: ids.own, qty: 2, unit: "pcs" }, // 2 × 30 g
        { product_id: ids.product, variant_id: ids.shared, qty: 1, unit: "pcs" }, // 1 × 10 g
      ],
    });
    expect(res.ok).toBe(true);

    const { data: moves } = await admin.from("stock_ledger").select("item_id, qty_delta").eq("ref_id", ids.entry);
    expect(moves).toHaveLength(1);
    expect(Number(moves![0].qty_delta)).toBe(-70);

    const { data: beans } = await admin.from("items").select("on_hand").eq("id", ids.ingredient).single();
    expect(Number(beans!.on_hand)).toBe(930);
  });
});
