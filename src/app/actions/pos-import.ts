"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { fetchAll } from "@/lib/reports";
import { NEW_PRODUCT, resolveReceipts, type PosCatalog, type PosFormat, type PosReceipt } from "@/lib/pos-import";

export type SavedPosFormat = PosFormat & { id: string };

/** Products, variants (with their value names), add-on prices and payment methods. */
async function loadCatalog(supabase: SupabaseClient): Promise<PosCatalog> {
  type Item = { id: string; name: string; sell_price: number | null; variant_price_each: boolean; is_addon: boolean; status: string };
  type Variant = { id: string; product_id: string; price: number | null; is_active: boolean; value_ids: string[] };
  const [items, variants, values, links, methods] = await Promise.all([
    fetchAll<Item>((a, b) =>
      supabase.from("items").select("id, name, sell_price, variant_price_each, is_addon, status").eq("type", "product").is("deleted_at", null).order("id").range(a, b),
    ),
    fetchAll<Variant>((a, b) => supabase.from("product_variants").select("id, product_id, price, is_active, value_ids").order("id").range(a, b)),
    fetchAll<{ id: string; name: string }>((a, b) => supabase.from("product_option_values").select("id, name").order("id").range(a, b)),
    fetchAll<{ addon_id: string; product_id: string; price: number | null }>((a, b) =>
      supabase.from("product_addons").select("addon_id, product_id, price").order("addon_id").order("product_id").range(a, b),
    ),
    supabase.from("payment_methods").select("name").order("name"),
  ]);
  const valueName = new Map(values.map((v) => [v.id, v.name]));
  return {
    products: items.map((i) => ({
      id: i.id,
      name: i.name,
      sellPrice: i.sell_price == null ? null : Number(i.sell_price),
      variantPriceEach: !!i.variant_price_each,
      isAddon: !!i.is_addon,
      status: i.status,
    })),
    variants: variants.map((v) => ({
      id: v.id,
      productId: v.product_id,
      price: v.price == null ? null : Number(v.price),
      isActive: v.is_active,
      values: v.value_ids.map((id) => valueName.get(id) ?? ""),
    })),
    addonLinks: links.map((l) => ({ addonId: l.addon_id, productId: l.product_id, price: l.price == null ? null : Number(l.price) })),
    paymentMethods: ((methods.data ?? []) as { name: string }[]).map((m) => m.name),
  };
}

function rowToFormat(r: Record<string, unknown>): SavedPosFormat {
  const options = (r.options ?? {}) as Partial<PosFormat["options"]>;
  return {
    id: r.id as string,
    name: r.name as string,
    columns: (r.columns ?? {}) as PosFormat["columns"],
    options: { dateFormat: options.dateFormat ?? "dmy", statuses: options.statuses ?? [], once: options.once ?? [] },
    products: (r.products ?? {}) as PosFormat["products"],
    modifiers: (r.modifiers ?? {}) as PosFormat["modifiers"],
    payments: (r.payments ?? {}) as PosFormat["payments"],
  };
}

/** What the import dialog needs: the saved formats and the catalog to match against. */
export async function getPosImportSetup(): Promise<{ ok: true; formats: SavedPosFormat[]; catalog: PosCatalog } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SALES_CREATE)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const [{ data, error }, catalog] = await Promise.all([
    supabase.from("pos_import_formats").select("id, name, columns, options, products, modifiers, payments").order("name"),
    loadCatalog(supabase),
  ]);
  if (error) return { ok: false, error: error.message };
  return { ok: true, formats: (data ?? []).map(rowToFormat), catalog };
}

/** Receipt keys of this format already imported in the date range. */
export async function getImportedReceiptKeys(formatId: string, from: string, to: string): Promise<string[]> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.SALES_CREATE)) return [];
  const supabase = await createClient();
  const rows = await fetchAll<{ receipt_key: string }>((a, b) =>
    supabase
      .from("pos_import_receipts")
      .select("receipt_key")
      .eq("format_id", formatId)
      .gte("receipt_date", from)
      .lte("receipt_date", to)
      .order("id")
      .range(a, b),
  );
  return rows.map((r) => r.receipt_key);
}

const formatSchema = z.object({
  name: z.string().trim().min(1, "Name the format").max(80),
  columns: z.record(z.string(), z.string()),
  options: z.object({
    dateFormat: z.enum(["dmy", "mdy", "ymd"]),
    statuses: z.array(z.string()),
    once: z.array(z.enum(["discount", "serviceCharge", "tax"])),
  }),
  products: z.record(z.string(), z.object({ productId: z.string().nullable(), variantId: z.string().uuid().nullable() })),
  modifiers: z.record(
    z.string(),
    z.union([
      z.object({ kind: z.literal("ignore") }),
      z.object({ kind: z.literal("addon"), productId: z.string().uuid() }),
      z.object({ kind: z.literal("variant"), value: z.string() }),
    ]),
  ),
  payments: z.record(z.string(), z.string().nullable()),
});

const receiptSchema = z.object({
  key: z.string().min(1).max(300),
  number: z.string(),
  date: z.string().nullable(),
  rawDate: z.string(),
  status: z.string(),
  payment: z.string(),
  discount: z.number(),
  serviceCharge: z.number(),
  tax: z.number(),
  lines: z.array(z.object({ name: z.string(), variant: z.string(), modifiers: z.string(), qty: z.number(), price: z.number(), gross: z.number() })),
});

export type PosImportResult =
  | { ok: true; formatId: string; format: PosFormat; added: number; skipped: number; entriesCreated: number; entriesUpdated: number }
  | { ok: false; error: string };

/**
 * Save the format (with any new matches) and import a batch of receipts. The
 * dialog sends a big file in batches: the first creates the format and any
 * new archived products, the rest pass its id. Receipts are resolved again
 * here against the live catalog, then added in one transaction by
 * import_pos_receipts, which skips receipts already imported.
 */
export async function importPosSales(input: {
  formatId: string | null;
  format: unknown;
  receipts: unknown;
  /** Usual POS price of each product created on import, over the whole file. */
  newPrices?: Record<string, number>;
}): Promise<PosImportResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SALES_CREATE)) return { ok: false, error: "No permission" };
  const fp = formatSchema.safeParse(input.format);
  if (!fp.success) return { ok: false, error: fp.error.issues[0].message };
  const rp = z.array(receiptSchema).max(5000).safeParse(input.receipts);
  if (!rp.success) return { ok: false, error: "The file couldn't be read. Upload it again." };
  const format = fp.data as PosFormat;
  const receipts = rp.data as PosReceipt[];
  const supabase = await createClient();

  // Products sold on the POS but not here: created archived, at their usual POS price.
  const toCreate = Object.entries(format.products).filter(([, t]) => t.productId === NEW_PRODUCT).map(([name]) => name);
  for (const name of toCreate) {
    const { data: existing } = await supabase.from("items").select("id").eq("type", "product").is("deleted_at", null).eq("name", name).limit(1).maybeSingle();
    let id = (existing as { id: string } | null)?.id;
    if (!id) {
      const prices = new Map<number, number>();
      for (const r of receipts) for (const l of r.lines) if (l.name === name && l.price > 0) prices.set(l.price, (prices.get(l.price) ?? 0) + l.qty);
      const given = Number(input.newPrices?.[name]);
      const price = Number.isFinite(given) && given >= 0 ? given : [...prices.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
      const { data: created, error } = await supabase
        .from("items")
        .insert({ name, type: "product", unit: "pcs", sell_price: price, status: "archived", is_sellable: false, created_by: profile.id, updated_by: profile.id })
        .select("id")
        .single();
      if (error || !created) return { ok: false, error: `Couldn't create ${name}: ${error?.message ?? "unknown error"}` };
      id = created.id as string;
    }
    format.products[name] = { productId: id, variantId: null };
  }

  const row = {
    name: format.name,
    columns: format.columns,
    options: format.options,
    products: format.products,
    modifiers: format.modifiers,
    payments: format.payments,
    updated_by: profile.id,
    updated_at: new Date().toISOString(),
  };
  let formatId = input.formatId;
  if (formatId) {
    const { error } = await supabase.from("pos_import_formats").update(row).eq("id", formatId);
    if (error) return { ok: false, error: error.code === "23505" ? "Another format already has this name." : error.message };
  } else {
    const { data, error } = await supabase.from("pos_import_formats").insert({ ...row, created_by: profile.id }).select("id").single();
    if (error || !data) return { ok: false, error: error?.code === "23505" ? "Another format already has this name." : error?.message ?? "Couldn't save the format" };
    formatId = data.id as string;
  }

  const catalog = await loadCatalog(supabase);
  const { receipts: resolved, problems } = resolveReceipts(receipts, format, catalog);
  if (problems.unmatchedProducts.length) return { ok: false, error: `Match these products first: ${problems.unmatchedProducts.slice(0, 5).join(", ")}` };
  if (problems.unmatchedPayments.length) return { ok: false, error: `Match these payment methods first: ${problems.unmatchedPayments.slice(0, 5).join(", ")}` };
  if (problems.noVariant.length) return { ok: false, error: `Choose a variant for: ${problems.noVariant.slice(0, 5).join(", ")}` };

  let result = { receipts_added: 0, receipts_skipped: 0, entries_created: 0, entries_updated: 0 };
  if (resolved.length) {
    const { data, error } = await supabase.rpc("import_pos_receipts", {
      p_format: formatId,
      p_receipts: resolved.map((r) => ({ key: r.key, date: r.date, discount: r.discount, sc: r.sc, tax: r.tax, method: r.method, lines: r.lines })),
    });
    if (error) return { ok: false, error: error.message };
    result = data as typeof result;
  }

  revalidatePath("/sales");
  revalidatePath("/reports", "layout");
  return {
    ok: true,
    formatId,
    format,
    added: result.receipts_added,
    skipped: result.receipts_skipped,
    entriesCreated: result.entries_created,
    entriesUpdated: result.entries_updated,
  };
}
