import "server-only";

import { revalidatePath } from "next/cache";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/service";
import { isSuperRole } from "@/lib/permissions";
import { compatibleUnits, convert, formatNum } from "@/lib/units";
import { formatRp } from "@/lib/format";
import type { UnitCode } from "@/lib/supabase/types";
import { applyStockAdjustment } from "@/lib/ops/stock-adjustment";
import { completePrepOrderCore, createPrepOrderCore } from "@/lib/ops/prep-orders";
import { updatePurchaseRequestItemCore } from "@/lib/ops/purchase-requests";
import { setDailyCountedQty } from "@/lib/ops/daily-count";
import type { LinkedAccount } from "./account";
import { findByName } from "./text";

/*
 * Data-changing actions over Telegram — ADMIN/OWNER ONLY.
 *
 * Claude never changes data directly: each propose_* tool validates the input,
 * resolves names to records and stores a pending action with a human summary.
 * The bot shows it with ✅ Jalankan / ❌ Batal; only the same Telegram user can
 * confirm, within 30 minutes. Execution reuses the same core functions as the
 * web app (src/lib/ops/*), so stock ledger, conversions and roll-ups match.
 */

export type Proposal = { id: string; summary: string };

type Kind = "stock_adjustment" | "daily_count" | "pr_decision" | "prep_production" | "sell_price";

const TZ = "Asia/Jakarta";
const todayLocal = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

export function isOpsAdmin(account: LinkedAccount): boolean {
  return account.isOwner || isSuperRole(account.role);
}

function db() {
  return createServiceClient();
}

type StockItem = {
  id: string;
  name: string;
  unit: string;
  type: string;
  purchase_unit: string | null;
  item_unit_conversions: { from_unit: string }[];
};

async function stockItems(): Promise<StockItem[]> {
  const { data } = await db()
    .from("items")
    .select("id, name, unit, type, purchase_unit, item_unit_conversions(from_unit)")
    .in("type", ["ingredient", "prep_item", "supply"])
    .is("deleted_at", null)
    .limit(5000);
  return (data ?? []) as StockItem[];
}

function allowedUnits(it: StockItem): string[] {
  return [
    ...new Set([
      it.unit.toLowerCase(),
      ...compatibleUnits(it.unit as UnitCode).map((u) => u.toLowerCase()),
      ...it.item_unit_conversions.map((c) => c.from_unit.toLowerCase()),
      ...(it.purchase_unit ? [it.purchase_unit.toLowerCase()] : []),
    ]),
  ];
}

async function store(
  account: LinkedAccount,
  telegramUserId: number,
  kind: Kind,
  payload: unknown,
  summary: string,
  out: Proposal[],
): Promise<string> {
  const { data, error } = await db()
    .from("telegram_pending_actions")
    .insert({ telegram_user_id: telegramUserId, profile_id: account.profileId, kind, payload, summary })
    .select("id")
    .single();
  if (error || !data) return `Gagal menyiapkan aksi: ${error?.message ?? "unknown"}`;
  out.push({ id: data.id as string, summary });
  return `Usulan dibuat dan MENUNGGU KONFIRMASI tombol ✅ dari pengguna (belum dijalankan):\n${summary}`;
}

/** Resolve a PR reference like "74E3-36A7" / "74e336a7" (or none = latest pending). */
async function findRequest(ref?: string | null) {
  const supabase = db();
  const hex = (ref ?? "").toLowerCase().replace(/[^0-9a-f]/g, "");
  let q = supabase
    .from("purchase_requests")
    .select("id, number, status, created_at, creator:profiles!created_by(full_name, email), purchase_request_items(id, qty, unit, status, item:items!item_id(name))")
    .order("created_at", { ascending: false })
    .limit(1);
  if (hex.length >= 8) {
    const p = hex.slice(0, 8);
    q = q.gte("id", `${p}-0000-0000-0000-000000000000`).lte("id", `${p}-ffff-ffff-ffff-ffffffffffff`);
  } else {
    q = q.eq("status", "pending");
  }
  const { data } = await q.maybeSingle();
  return data as unknown as {
    id: string;
    number: number;
    status: string;
    creator: { full_name: string | null; email: string } | null;
    purchase_request_items: { id: string; qty: number; unit: string; status: string; item: { name: string } | null }[];
  } | null;
}

/** Claude tools that create pending actions. Empty unless the account is admin/owner. */
export function proposalTools(account: LinkedAccount, telegramUserId: number, out: Proposal[]) {
  if (!isOpsAdmin(account)) return [];

  return [
    betaZodTool({
      name: "propose_stock_adjustment",
      description:
        "Usulkan stock adjustment: barang masuk (in) atau keluar/waste/rusak/terbuang (out). Hanya membuat usulan yang harus dikonfirmasi pengguna.",
      inputSchema: z.object({
        direction: z.enum(["in", "out"]).describe("in = barang masuk, out = keluar/waste/rusak/terbuang"),
        reason: z.string().describe("Alasan singkat, misalnya 'Waste - basi' atau 'Barang datang dari supplier'"),
        items: z
          .array(z.object({ name: z.string(), qty: z.number(), unit: z.string().describe("Satuan, misalnya g, kg, ml, pcs") }))
          .min(1),
      }),
      run: async ({ direction, reason, items }) => {
        const all = await stockItems();
        const rows: { item_id: string; qty: number; unit: string; name: string }[] = [];
        for (const it of items) {
          const [m] = findByName(all, (x) => [x.name], it.name, 1);
          if (!m) return `Bahan "${it.name}" tidak ditemukan. Tanyakan nama yang benar.`;
          const unit = it.unit.trim().toLowerCase();
          if (!(it.qty > 0)) return `Jumlah untuk ${m.name} harus lebih dari 0.`;
          if (!allowedUnits(m).includes(unit)) return `Satuan "${unit}" tidak dikenal untuk ${m.name} (pakai: ${allowedUnits(m).join(", ")}).`;
          rows.push({ item_id: m.id, qty: it.qty, unit, name: m.name });
        }
        const payload = {
          direction,
          reason: reason.slice(0, 100),
          adjustment_date: todayLocal(),
          items: rows.map(({ item_id, qty, unit }) => ({ item_id, qty, unit })),
        };
        const summary = [
          `📦 Stock ${direction === "in" ? "MASUK" : "KELUAR"} — ${reason.slice(0, 100)}`,
          ...rows.map((r) => `- ${r.name} ${direction === "in" ? "+" : "−"}${formatNum(r.qty)} ${r.unit}`),
        ].join("\n");
        return store(account, telegramUserId, "stock_adjustment", payload, summary, out);
      },
    }),

    betaZodTool({
      name: "propose_daily_count",
      description:
        "Usulkan pengisian hasil hitung (counted qty) di daily stock count HARI INI. Hitungan harian harus sudah dibuat di aplikasi.",
      inputSchema: z.object({
        items: z.array(z.object({ name: z.string(), counted_qty: z.number(), unit: z.string().optional() })).min(1),
      }),
      run: async ({ items }) => {
        const { data: count } = await db()
          .from("daily_stock_counts")
          .select("id, status, count_date, daily_stock_count_items(item_id, unit, item:items(name))")
          .eq("count_date", todayLocal())
          .neq("status", "completed")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!count) return "Belum ada daily stock count hari ini yang terbuka. Buat dulu di aplikasi (Stock → Daily stock count).";
        const lines = (count.daily_stock_count_items ?? []) as unknown as { item_id: string; unit: string; item: { name: string } | null }[];
        const entries: { item_id: string; counted_qty: number }[] = [];
        const shown: string[] = [];
        for (const it of items) {
          const [m] = findByName(lines, (l) => [l.item?.name ?? ""], it.name, 1);
          if (!m) return `"${it.name}" tidak ada di daily stock count hari ini.`;
          let qty = it.counted_qty;
          const unit = (it.unit ?? m.unit).toLowerCase();
          if (unit !== m.unit.toLowerCase()) {
            const v = convert(qty, unit as UnitCode, m.unit as UnitCode);
            if (v == null) return `Satuan "${unit}" tidak bisa dikonversi ke ${m.unit} untuk ${m.item?.name}.`;
            qty = v;
          }
          if (!(qty >= 0)) return `Jumlah hitung untuk ${m.item?.name} tidak valid.`;
          entries.push({ item_id: m.item_id, counted_qty: qty });
          shown.push(`- ${m.item?.name}: ${formatNum(qty)} ${m.unit}`);
        }
        const summary = [`📝 Daily stock count ${count.count_date} — isi hasil hitung`, ...shown].join("\n");
        return store(account, telegramUserId, "daily_count", { count_id: count.id, entries }, summary, out);
      },
    }),

    betaZodTool({
      name: "propose_pr_decision",
      description:
        "Usulkan approve atau reject purchase request. ref = nomor PR (misalnya 74E3-36A7); kosongkan untuk PR pending terbaru. items opsional untuk memilih barang tertentu; kosong = semua barang yang masih pending.",
      inputSchema: z.object({
        ref: z.string().optional(),
        decision: z.enum(["approved", "rejected"]),
        items: z.array(z.string()).optional(),
      }),
      run: async ({ ref, decision, items }) => {
        const req = await findRequest(ref);
        if (!req) return ref ? `Purchase request ${ref} tidak ditemukan.` : "Tidak ada purchase request yang pending.";
        let targets = req.purchase_request_items.filter((i) => i.status === "pending");
        if (items?.length) {
          targets = items
            .map((n) => findByName(req.purchase_request_items, (i) => [i.item?.name ?? ""], n, 1)[0])
            .filter((x): x is (typeof targets)[number] => !!x);
        }
        if (targets.length === 0) return `Tidak ada barang pending di PR #${req.number} yang cocok.`;
        const who = req.creator?.full_name || req.creator?.email?.split("@")[0] || "—";
        const summary = [
          `${decision === "approved" ? "✅ APPROVE" : "⛔ REJECT"} PR #${req.number} (dari ${who})`,
          ...targets.map((t) => `- ${t.item?.name ?? "?"} ${formatNum(Number(t.qty))} ${t.unit}`),
        ].join("\n");
        return store(account, telegramUserId, "pr_decision", { item_ids: targets.map((t) => t.id), decision }, summary, out);
      },
    }),

    betaZodTool({
      name: "propose_prep_production",
      description:
        "Usulkan pencatatan produksi bahan setengah jadi (resep WIP), misalnya bikin 2 batch Ube Syrup: mengurangi bahan baku dan menambah stok WIP. actual_qty opsional (hasil sebenarnya, default = hasil resep × batch).",
      inputSchema: z.object({
        recipe: z.string(),
        batches: z.number().positive(),
        actual_qty: z.number().positive().optional(),
        unit: z.string().optional().describe("Satuan actual_qty, default satuan hasil resep"),
      }),
      run: async ({ recipe, batches, actual_qty, unit }) => {
        const { data } = await db()
          .from("recipes")
          .select("id, name, product_id, yield_qty, unit, weight_per_pcs, station, recipe_items(item_id, quantity, unit, item:items!item_id(name))")
          .eq("recipe_type", "wip")
          .not("product_id", "is", null)
          .limit(2000);
        const recipes = (data ?? []) as unknown as {
          id: string;
          name: string;
          product_id: string;
          yield_qty: number;
          unit: string | null;
          weight_per_pcs: number | null;
          recipe_items: { item_id: string; quantity: number; unit: string; item: { name: string } | null }[];
        }[];
        const [r] = findByName(recipes, (x) => [x.name], recipe, 1);
        if (!r) return `Resep WIP "${recipe}" tidak ditemukan.`;
        if (r.recipe_items.length === 0) return `Resep ${r.name} belum punya bahan.`;
        const yieldUnit = r.unit ?? "pcs";

        // Pre-checks so we never offer a ✅ that would fail (or leave stock inconsistent).
        const ids = [r.product_id, ...r.recipe_items.map((ri) => ri.item_id)];
        const { data: stockRows } = await db().from("items").select("id, name, unit, on_hand").in("id", ids);
        const byId = new Map(((stockRows ?? []) as { id: string; name: string; unit: string; on_hand: number }[]).map((x) => [x.id, x]));
        const product = byId.get(r.product_id);
        if (product && product.unit !== yieldUnit && convert(1, yieldUnit as UnitCode, product.unit as UnitCode) == null && r.weight_per_pcs == null) {
          return `Tidak bisa dicatat: resep ${r.name} menghasilkan ${yieldUnit}, tapi stok ${product.name} dalam ${product.unit}. Samakan satuannya di aplikasi (atau nyalakan "Piece weight") dulu.`;
        }
        const short = r.recipe_items
          .map((ri) => {
            const s = byId.get(ri.item_id);
            const need = s ? (convert(Number(ri.quantity) * batches, ri.unit as UnitCode, s.unit as UnitCode) ?? Number(ri.quantity) * batches) : 0;
            return s && Number(s.on_hand) < need ? `${s.name} (butuh ${formatNum(need)} ${s.unit}, ada ${formatNum(Number(s.on_hand))} ${s.unit})` : null;
          })
          .filter(Boolean);
        if (short.length) return `Stok bahan tidak cukup untuk ${formatNum(batches)} batch ${r.name}: ${short.join("; ")}. Catat barang masuk dulu atau kurangi batch.`;
        const target = Number(r.yield_qty) * batches;
        const outUnit = (unit ?? yieldUnit).toLowerCase();
        let actual = actual_qty ?? target;
        if (actual_qty != null && outUnit !== yieldUnit.toLowerCase()) {
          const v = convert(actual_qty, outUnit as UnitCode, yieldUnit as UnitCode);
          if (v == null) return `Satuan "${outUnit}" tidak bisa dikonversi ke ${yieldUnit}.`;
          actual = v;
        }
        const ingredients = r.recipe_items.map((ri) => ({
          item_id: ri.item_id,
          qty_needed: Number(ri.quantity) * batches,
          unit: ri.unit,
          name: ri.item?.name ?? "?",
        }));
        const payload = {
          recipe_id: r.id,
          product_id: r.product_id,
          batch_count: batches,
          target_qty: target,
          unit: yieldUnit,
          prep_date: todayLocal(),
          notes: "Dari Telegram",
          items: ingredients.map(({ item_id, qty_needed, unit }) => ({ item_id, qty_needed, unit })),
          actual_qty: actual,
        };
        const summary = [
          `🧪 Produksi ${r.name} — ${formatNum(batches)} batch`,
          `Hasil: ${formatNum(actual)} ${yieldUnit}${actual !== target ? ` (target ${formatNum(target)} ${yieldUnit})` : ""}`,
          "Bahan terpakai:",
          ...ingredients.map((i) => `- ${i.name} −${formatNum(i.qty_needed)} ${i.unit}`),
        ].join("\n");
        return store(account, telegramUserId, "prep_production", payload, summary, out);
      },
    }),

    betaZodTool({
      name: "propose_sell_price",
      description: "Usulkan perubahan harga jual produk (Rupiah).",
      inputSchema: z.object({ product: z.string(), price: z.number().nonnegative().describe("Harga jual baru dalam Rupiah") }),
      run: async ({ product, price }) => {
        const { data } = await db()
          .from("items")
          .select("id, name, sell_price, type, is_sellable")
          .or("type.eq.product,and(type.eq.prep_item,is_sellable.eq.true)")
          .is("deleted_at", null)
          .limit(5000);
        const products = (data ?? []) as { id: string; name: string; sell_price: number | null }[];
        const [p] = findByName(products, (x) => [x.name], product, 1);
        if (!p) return `Produk "${product}" tidak ditemukan.`;
        const rounded = Math.round(price);
        const summary = `💰 Harga jual ${p.name}: ${p.sell_price != null ? formatRp(Number(p.sell_price)) : "—"} → ${formatRp(rounded)}`;
        return store(account, telegramUserId, "sell_price", { item_id: p.id, price: rounded }, summary, out);
      },
    }),
  ];
}

// ─── Execution (after ✅) ────────────────────────────────────────────────────

export async function resolvePendingAction(
  actionId: string,
  telegramUserId: number,
  account: LinkedAccount | { error: string },
  confirm: boolean,
): Promise<{ toast: string; result?: string }> {
  const supabase = db();
  const { data: act } = await supabase
    .from("telegram_pending_actions")
    .select("id, telegram_user_id, profile_id, kind, payload, summary, status, expires_at")
    .eq("id", actionId)
    .maybeSingle();
  if (!act) return { toast: "Aksi tidak ditemukan." };
  if (Number(act.telegram_user_id) !== telegramUserId) return { toast: "Hanya yang meminta yang bisa menekan tombol ini." };
  if (act.status !== "pending") return { toast: act.status === "executed" ? "Sudah dijalankan." : "Aksi ini sudah tidak aktif." };

  if (!confirm) {
    await supabase.from("telegram_pending_actions").update({ status: "cancelled" }).eq("id", actionId).eq("status", "pending");
    return { toast: "Dibatalkan", result: "❌ Dibatalkan" };
  }
  if (new Date(act.expires_at as string).getTime() < Date.now()) {
    await supabase.from("telegram_pending_actions").update({ status: "cancelled", result: "expired" }).eq("id", actionId);
    return { toast: "Kedaluwarsa", result: "⌛ Kedaluwarsa (lebih dari 30 menit). Minta ulang ke bot." };
  }
  if ("error" in account || !isOpsAdmin(account) || account.profileId !== act.profile_id) {
    return { toast: "Tidak ada izin", result: "🔒 Hanya admin/owner yang bisa mengubah data lewat bot." };
  }

  // Claim atomically so a double tap can't run it twice.
  const { data: claimed } = await supabase
    .from("telegram_pending_actions")
    .update({ status: "executing" })
    .eq("id", actionId)
    .eq("status", "pending")
    .select("id");
  if (!claimed || claimed.length === 0) return { toast: "Sedang/sudah diproses." };

  const res = await execute(act.kind as Kind, act.payload as Record<string, unknown>, account);
  await supabase
    .from("telegram_pending_actions")
    .update({ status: res.ok ? "executed" : "failed", result: res.ok ? "ok" : res.error, executed_at: new Date().toISOString() })
    .eq("id", actionId);
  return res.ok ? { toast: "Berhasil", result: "✅ Berhasil dijalankan" } : { toast: "Gagal", result: `⚠️ Gagal: ${res.error}` };
}

async function execute(kind: Kind, payload: Record<string, unknown>, account: LinkedAccount) {
  const supabase = db();
  const pid = account.profileId;
  switch (kind) {
    case "stock_adjustment": {
      const res = await applyStockAdjustment(supabase, pid, payload);
      if (res.ok) {
        revalidatePath("/stock/adjustments");
        revalidatePath("/inventory", "layout");
      }
      return res;
    }
    case "daily_count": {
      const p = payload as { count_id: string; entries: { item_id: string; counted_qty: number }[] };
      const res = await setDailyCountedQty(supabase, pid, p.count_id, p.entries);
      if (res.ok) {
        revalidatePath("/stock/daily-counts");
        revalidatePath(`/stock/daily-counts/${p.count_id}`);
      }
      return res;
    }
    case "pr_decision": {
      const p = payload as { item_ids: string[]; decision: "approved" | "rejected" };
      for (const itemId of p.item_ids) {
        const res = await updatePurchaseRequestItemCore(supabase, pid, itemId, { status: p.decision });
        if (!res.ok) return res;
      }
      revalidatePath("/purchasing/requests");
      return { ok: true as const };
    }
    case "prep_production": {
      const { actual_qty, ...order } = payload as Record<string, unknown> & { actual_qty: number };
      const created = await createPrepOrderCore(supabase, { id: pid, is_owner: account.isOwner, permissions: account.permissions }, order);
      if (!created.ok || !created.id) return created.ok ? { ok: false as const, error: "Prep order not created" } : created;
      const done = await completePrepOrderCore(supabase, pid, created.id, actual_qty);
      if (!done.ok) {
        // Don't leave a dangling pending order behind a failed completion.
        await supabase.from("prep_orders").update({ status: "cancelled", updated_by: pid }).eq("id", created.id).eq("status", "pending");
      }
      revalidatePath("/prep-orders");
      revalidatePath("/inventory", "layout");
      return done;
    }
    case "sell_price": {
      const p = payload as { item_id: string; price: number };
      const { error } = await supabase.from("items").update({ sell_price: p.price, updated_by: pid }).eq("id", p.item_id);
      if (error) return { ok: false as const, error: error.message };
      revalidatePath("/inventory", "layout");
      return { ok: true as const };
    }
  }
}
