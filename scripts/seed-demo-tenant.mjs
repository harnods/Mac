#!/usr/bin/env node
// Seed the fictional demo tenant "Central Perk" (slug central-perk) used for Help
// Center screenshots, on the local Supabase unless told otherwise (below).
// Re-runnable: an existing tenant with the slug is deleted and rebuilt. Every
// write is pinned to the demo tenant; no other tenant is read for content or
// modified.
//
// Usage: node scripts/seed-demo-tenant.mjs
//
// A hosted demo (e.g. on superp.app) is the same data in a tenant of its own:
//   SEED_SUPABASE_URL=https://db.example SEED_SERVICE_ROLE_KEY=... \
//   SEED_SLUG=central-perk-demo SEED_NAME="Central Perk Demo" SEED_PASSWORD=... \
//   node scripts/seed-demo-tenant.mjs --remote
// A remote run needs --remote, a slug ending in "-demo" (the only tenant it may
// delete and rebuild) and a password from the environment (never the one in
// this file).
//
// Dates are relative to today (Asia/Jakarta) so the data always looks recent.
// Stock is simulated in time order, writing the same rows the app writes
// (documents + stock_ledger + items.on_hand / costs).

import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import ws from "ws";
import { createClient } from "@supabase/supabase-js";

// Provide WebSocket for Node 20 (realtime-js needs it even though we don't use it).
globalThis.WebSocket = ws;

const envText = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
const env = Object.fromEntries(
  envText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);

const url = process.env.SEED_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SEED_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
const REMOTE = host !== "127.0.0.1" && host !== "localhost";
const SLUG = process.env.SEED_SLUG ?? "central-perk";
const NAME = process.env.SEED_NAME ?? "Central Perk";
const PASSWORD = process.env.SEED_PASSWORD ?? "demo-Perk-2026";
if (REMOTE) {
  const problems = [
    !process.argv.includes("--remote") && "pass --remote to seed a hosted database",
    !SLUG.endsWith("-demo") && `SEED_SLUG (${SLUG}) must end in "-demo"`,
    !process.env.SEED_PASSWORD && "set SEED_PASSWORD (the default one is in the repo)",
  ].filter(Boolean);
  if (problems.length) {
    console.error(`Refusing to seed ${host}:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`Seeding ${NAME} (${SLUG}) on ${host}.`);
}

const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });


// ── Helpers ──────────────────────────────────────────────────────────────────
let T = null; // demo tenant id

function fail(what, error) {
  throw new Error(`${what}: ${error?.message ?? error}`);
}

/**
 * Columns the target database does not have (a hosted database can be behind
 * the local one, e.g. the updated_by stamps). Dropped from every write, once
 * reported, so the rest of the data still goes in.
 */
const missingCols = new Map();
function strip(table, row) {
  const gone = missingCols.get(table);
  if (!gone) return row;
  return Object.fromEntries(Object.entries(row).filter(([k]) => !gone.has(k)));
}
/** Run a write; on an unknown column, note it, drop it and try again. */
async function write(table, rows, run) {
  for (;;) {
    const { data, error } = await run(Array.isArray(rows) ? rows.map((r) => strip(table, r)) : strip(table, rows));
    const col = /Could not find the '(\w+)' column/.exec(error?.message ?? "")?.[1];
    if (!col || missingCols.get(table)?.has(col)) return { data, error };
    if (!missingCols.has(table)) missingCols.set(table, new Set());
    missingCols.get(table).add(col);
    console.log(`  (${table}.${col} is not in this database; leaving it out)`);
  }
}

/** Insert rows for the demo tenant and return them. */
async function ins(table, rows, select = "*") {
  const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({ ...r, tenant_id: T }));
  if (list.length === 0) return [];
  // A bulk insert sends NULL for a column some rows leave out, which skips the
  // column default. So rows go in runs that share the same set of columns.
  const runs = [];
  for (const row of list) {
    const sig = Object.keys(row).sort().join(",");
    const last = runs[runs.length - 1];
    if (last && last.sig === sig && last.rows.length < 400) last.rows.push(row);
    else runs.push({ sig, rows: [row] });
  }
  const out = [];
  for (const run of runs) {
    const { data, error } = await write(table, run.rows, (r) => db.from(table).insert(r).select(select));
    if (error) fail(`insert ${table}`, error);
    out.push(...data);
  }
  return out;
}
async function ins1(table, row, select = "*") {
  return (await ins(table, row, select))[0];
}
/**
 * Insert rows for the demo tenant, or take over the ones create_tenant's
 * starter data already made (same tenant + key), and return them all.
 */
async function put(table, rows, key, select = "*") {
  const list = rows.map((r) => ({ ...r, tenant_id: T }));
  const { data, error } = await write(table, list, (r) => db.from(table).upsert(r, { onConflict: `tenant_id,${key}` }).select(select));
  if (error) fail(`upsert ${table}`, error);
  return data;
}
/** Update rows of the demo tenant matching `match`. */
async function upd(table, patch, match) {
  const { error } = await write(table, patch, (p) => {
    let q = db.from(table).update(p).eq("tenant_id", T);
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
    return q;
  });
  if (error) fail(`update ${table}`, error);
}

// Deterministic pseudo-random numbers, so each run produces the same story.
let seed = 20260101;
function rnd() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const pad = (n) => String(n).padStart(2, "0");
const TODAY = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
/** A date `n` days from today (negative = past). */
const day = (n) => addDays(TODAY, n);
/** Timestamp for a date + Jakarta wall-clock time. */
const at = (iso, hm) => `${iso}T${hm}:00+07:00`;
/** 0 = Monday … 6 = Sunday (matches roster_shifts.weekday). */
const weekdayOf = (iso) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
function monthsAgo(n, dom) {
  const [y, m] = TODAY.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 - n, dom));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
const hm = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const round4 = (n) => Math.round(n * 10000) / 10000;

// ── Payroll helpers (ported from src/lib/payroll.ts and src/lib/payroll-calc.ts) ──
function clampDay(year, month, dom) {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dom, last)));
}
const isoOf = (dt) => `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
function payrollPeriod(endYear, endMonth, startDay, endDay) {
  const start = clampDay(endYear, endMonth + (startDay > endDay ? -1 : 0), startDay);
  let end = clampDay(endYear, endMonth, endDay);
  if (startDay > endDay && endDay === startDay - 1) {
    const nextStart = clampDay(endYear, endMonth, startDay);
    end = new Date(Date.UTC(nextStart.getUTCFullYear(), nextStart.getUTCMonth(), nextStart.getUTCDate() - 1));
  }
  return { start: isoOf(start), end: isoOf(end) };
}
function currentPeriodAnchor(todayIso, startDay, endDay) {
  const [y, m] = todayIso.split("-").map(Number);
  const thisEnd = payrollPeriod(y, m - 1, startDay, endDay).end;
  const bump = startDay > endDay && todayIso > thisEnd ? 1 : 0;
  const a = new Date(Date.UTC(y, m - 1 + bump, 1));
  return { year: a.getUTCFullYear(), month: a.getUTCMonth() };
}
const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};
const daysInclusive = (a, b) => Math.floor((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000) + 1;
const rp = (n) => `Rp${n.toLocaleString("id-ID")}`;
const BASIS_LABEL = { late_days: "late day(s)", absent_days: "absent day(s)", present_days: "present day(s)" };

/** Same result as computePayslip() for the cases this seed uses. */
function computePayslip({ period, fullPeriodDays, employee, attendance, overtimeEntries, settings, overtime, components, adjustments }) {
  const inPeriod = (d) => d >= period.start && d <= period.end;
  const att = attendance.filter((a) => inPeriod(a.work_date));
  const ot = overtimeEntries.filter((e) => inPeriod(e.work_date));
  const periodDays = daysInclusive(period.start, period.end);
  const prorata = fullPeriodDays > periodDays ? periodDays / fullPeriodDays : 1;
  const workingDays = Math.round((periodDays * settings.working_days_per_week) / 7);
  const dayOffDays = Math.max(0, periodDays - workingDays);
  const presentDays = new Set(att.filter((a) => a.clock_in).map((a) => a.work_date)).size;
  const absentDays = new Set(att.filter((a) => a.shift && !a.clock_in && !a.clock_out).map((a) => a.work_date)).size;

  let overtimeHours = 0;
  if (overtime) {
    const byDate = new Map();
    for (const e of ot) byDate.set(e.work_date, (byDate.get(e.work_date) ?? 0) + Math.max(0, e.hours || 0));
    for (const [, hrs] of byDate) {
      const mins = Math.round(hrs * 60);
      let dayHours = Math.floor(mins / 60) + (mins % 60 > 30 ? 1 : 0);
      if (overtime.cap_hours) dayHours = Math.min(dayHours, overtime.max_hours_per_day);
      overtimeHours += dayHours;
    }
  }

  const lateDates = new Set();
  for (const a of att) {
    if (!a.shift?.start_time || !a.clock_in) continue;
    if (toMin(a.clock_in) > toMin(a.shift.start_time) + settings.late_grace_minutes) lateDates.add(a.work_date);
  }
  const vars = { late_days: lateDates.size, absent_days: absentDays, present_days: presentDays };

  const basic = employee.basic_salary ?? 0;
  const lines = [];
  const weeks = Math.max(1, Math.round(periodDays / 7));
  const amountFor = (rate, unit, perAttendance) => {
    if (unit === "day") {
      const days = perAttendance ? presentDays : workingDays;
      return { amount: Math.round(rate * days), detail: `${days} ${perAttendance ? "attended" : "working"} day(s) × ${rp(rate)}` };
    }
    if (unit === "week") return { amount: Math.round(rate * weeks), detail: `${weeks} week(s) × ${rp(rate)}` };
    return { amount: Math.round(rate * prorata), detail: prorata < 1 ? `Prorated ${periodDays}/${fullPeriodDays} days` : null };
  };

  lines.push({
    kind: "earning",
    label: "Basic salary",
    detail: prorata < 1 ? `Prorated ${periodDays}/${fullPeriodDays} days` : "Monthly",
    amount: Math.round(basic * prorata),
  });
  if (overtime && overtimeHours > 0) {
    lines.push({
      kind: "earning",
      label: "Overtime",
      detail: `${overtimeHours} hr(s) × ${rp(overtime.amount_per_hour)}/hr`,
      amount: Math.round(overtimeHours * overtime.amount_per_hour),
    });
  }
  for (const a of employee.allowances) {
    const meta = components[a.allowance_id];
    if (!meta) continue;
    if (meta.formula) {
      const value = vars[meta.formula.basis] ?? 0;
      const amount = Math.round(meta.formula.rate * value);
      if (amount === 0) continue;
      lines.push({ kind: meta.type, label: meta.name, detail: `${value} ${BASIS_LABEL[meta.formula.basis]} × ${rp(meta.formula.rate)}`, amount });
    } else if (a.amount) {
      const { amount, detail } = amountFor(a.amount, a.rate_unit ?? "month", !!a.per_attendance);
      if (amount === 0) continue;
      lines.push({ kind: meta.type, label: meta.name, detail, amount });
    }
  }
  if (settings.deduct_absence_from_salary && workingDays > 0 && absentDays > 0) {
    const base = Math.round(basic * prorata);
    lines.push({
      kind: "deduction",
      label: "Absence deduction",
      detail: `${absentDays} absent day(s) × (${rp(base)} ÷ ${workingDays})`,
      amount: Math.min(base, Math.round((base / workingDays) * absentDays)),
    });
  }
  for (const adj of adjustments ?? []) {
    if (!adj.amount) continue;
    const { amount, detail } = amountFor(adj.amount, adj.rate_unit ?? "month", !!adj.per_attendance);
    if (amount === 0) continue;
    lines.push({ kind: adj.type, label: adj.label, detail: detail ? `One-time · ${detail}` : "One-time", amount });
  }
  const earnings = lines.filter((l) => l.kind === "earning").reduce((s, l) => s + l.amount, 0);
  const deductions = lines.filter((l) => l.kind === "deduction").reduce((s, l) => s + l.amount, 0);
  return {
    working_days: workingDays,
    present_days: presentDays,
    absent_days: absentDays,
    day_off_days: dayOffDays,
    overtime_hours: overtimeHours,
    earnings_total: earnings,
    deductions_total: deductions,
    thp: earnings - deductions,
    lines,
  };
}

// ── 1. Tenant ────────────────────────────────────────────────────────────────
{
  const { data: existing, error } = await db.from("tenants").select("id").eq("slug", SLUG).maybeSingle();
  if (error) fail("look up tenant", error);
  if (existing) {
    const { error: delErr } = await db.rpc("delete_tenant", { p_tenant: existing.id });
    if (delErr) fail("delete_tenant", delErr);
    console.log(`Removed the previous ${SLUG} tenant.`);
  }
  const { data: tid, error: createErr } = await db.rpc("create_tenant", {
    p_slug: SLUG,
    p_name: NAME,
    p_modules: ["store", "hr", "recruitment"],
  });
  if (createErr || !tid) fail("create_tenant", createErr ?? "no id returned");
  T = tid;
  console.log(`Created tenant ${SLUG} (${T}).`);
}

// ── 2. Roles and logins ──────────────────────────────────────────────────────
const { data: permRows, error: permErr } = await db.from("permissions").select("key");
if (permErr) fail("read permissions", permErr);
const knownPerms = new Set(permRows.map((p) => p.key));

const MANAGER_PERMS = [
  "ingredients:read", "ingredients:create", "ingredients:edit",
  "assets:read", "assets:create", "assets:edit",
  "prep_items:read", "prep_items:create", "prep_items:edit",
  "products:read", "products:create", "products:edit",
  "categories:read", "categories:create", "categories:edit",
  "units:read", "units:create", "units:edit",
  "locations:read", "locations:create", "locations:edit",
  "stock_adjustments:read", "stock_adjustments:create",
  "stock_counts:read", "stock_counts:create", "stock_counts:edit",
  "daily_stock_counts:read", "daily_stock_counts:create", "daily_stock_counts:edit",
  "recipes:read", "recipes:create", "recipes:edit",
  "prep_orders:read", "prep_orders:create", "prep_orders:cancel", "prep_orders:complete",
  "sales:read", "sales:create", "sales:edit",
  "purchasing:read", "purchasing:request", "purchasing:purchase", "purchasing:approve",
  "employees:read", "employees:create", "employees:edit",
];
const CASHIER_PERMS = [
  "products:read", "ingredients:read",
  "sales:read", "sales:create",
  "daily_stock_counts:read", "daily_stock_counts:create",
  "stock_counts:read",
  "prep_orders:read",
  "purchasing:read", "purchasing:request",
];

const managerRole = await ins1("roles", {
  name: "Manager",
  description: "Runs the store day to day: stock, purchasing, sales and the crew",
  is_system: false,
  access_backoffice: true,
});
const cashierRole = await ins1("roles", {
  name: "Cashier",
  description: "Records sales and the closing stock count",
  is_system: false,
  access_backoffice: true,
});
await ins("role_permissions", [
  ...MANAGER_PERMS.filter((k) => knownPerms.has(k)).map((k) => ({ role_id: managerRole.id, permission_key: k })),
  ...CASHIER_PERMS.filter((k) => knownPerms.has(k)).map((k) => ({ role_id: cashierRole.id, permission_key: k })),
], "role_id");

/** Create a login in the demo tenant (same flow as scopeToTenant's createUser). */
async function createLogin({ email, fullName, role, isOwner = false }) {
  const { error: noteErr } = await db.from("pending_user_tenants").upsert({ email, tenant_id: T }, { onConflict: "email" });
  if (noteErr) fail(`note tenant for ${email}`, noteErr);
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName, role },
    app_metadata: { tenant_id: T },
  });
  if (error || !data?.user) {
    await db.from("pending_user_tenants").delete().eq("email", email).eq("tenant_id", T);
    fail(`create login ${email}`, error ?? "no user returned");
  }
  const id = data.user.id;
  const { data: prof, error: profErr } = await db.from("profiles").select("tenant_id").eq("id", id).maybeSingle();
  if (profErr || !prof || prof.tenant_id !== T) fail(`profile of ${email}`, profErr ?? "not placed in the demo tenant");
  await upd(
    "profiles",
    {
      full_name: fullName,
      role,
      is_owner: isOwner,
      must_change_password: false,
      access_backoffice: role !== "crew",
      access_crew: role === "crew",
    },
    { id },
  );
  return id;
}

const AYU = await createLogin({ email: "ayu@centralperk.example", fullName: "Ayu Lestari", role: "admin", isOwner: true });
const BIMA = await createLogin({ email: "bima@centralperk.example", fullName: "Bima Saputra", role: "Manager" });
console.log("Created the owner and manager logins.");

// ── 3. Business settings ─────────────────────────────────────────────────────
await upd(
  "business_settings",
  {
    name: NAME,
    address: "Jl. Senopati No. 12, Jakarta Selatan",
    phone: "021-0000-0012",
    email: "halo@centralperk.example",
    website: "https://centralperk.example",
    updated_by: AYU,
  },
  { id: 1 },
);

// ── 4. Store master data ─────────────────────────────────────────────────────
const SETUP_AT = at(day(-21), "09:00");
const stamp = { created_by: AYU, updated_by: AYU, created_at: SETUP_AT };

const catRows = await ins(
  "categories",
  [
    ...["Coffee", "Non-coffee", "Pastry", "Main course", "Add-on"].map((name) => ({ name, type: "product" })),
    ...["Coffee beans", "Dairy", "Syrups", "Dry goods", "Fresh produce", "Kitchen"].map((name) => ({ name, type: "ingredient" })),
    { name: "Packaging", type: "supply" },
  ].map((c) => ({ ...c, ...stamp })),
);
const cat = Object.fromEntries(catRows.map((c) => [c.name, c.id]));

await ins("units", ["bag", "pack", "bottle", "karton", "sleeve"].map((code) => ({ code, is_system: false, updated_by: AYU })), "code");

const stationRows = await put("stations", [{ name: "Bar", updated_by: AYU }, { name: "Kitchen", updated_by: AYU }], "name");
const station = Object.fromEntries(stationRows.map((s) => [s.name, s.code]));

await put("payment_methods", [{ name: "Cash", updated_by: AYU }, { name: "QRIS", updated_by: AYU }], "name", "id");

// Ingredients: stock unit, purchase unit ("1 bag = 1000 g") and the usual price per purchase unit.
const INGREDIENTS = [
  { key: "beans", name: "Espresso beans", brand: "Perk House Blend", cat: "Coffee beans", unit: "g", pu: "bag", puq: 1000, cost: 285000, opening: 6000 },
  { key: "milk", name: "Fresh milk", cat: "Dairy", unit: "ml", pu: "pack", puq: 1000, cost: 19500, opening: 36000 },
  { key: "palm", name: "Palm sugar syrup", cat: "Syrups", unit: "ml", pu: "bottle", puq: 750, cost: 48000, opening: 3000 },
  { key: "matcha", name: "Matcha powder", cat: "Dry goods", unit: "g", pu: "pack", puq: 500, cost: 210000, opening: 800 },
  { key: "butter", name: "Butter", cat: "Dairy", unit: "g", pu: "pack", puq: 500, cost: 62000, opening: 3000 },
  { key: "flour", name: "Flour", cat: "Dry goods", unit: "g", pu: "bag", puq: 1000, cost: 14500, opening: 14000 },
  { key: "lychee", name: "Lychee syrup", cat: "Syrups", unit: "ml", pu: "bottle", puq: 750, cost: 55000, opening: 2250 },
  { key: "tea", name: "Tea leaves", cat: "Dry goods", unit: "g", pu: "pack", puq: 250, cost: 38000, opening: 750 },
  { key: "sugar", name: "Sugar", cat: "Dry goods", unit: "g", pu: "bag", puq: 1000, cost: 16500, opening: 6000 },
  { key: "banana", name: "Banana", cat: "Fresh produce", unit: "g", pu: "kg", puq: 1000, cost: 22000, opening: 6000 },
  { key: "oatmilk", name: "Oat milk", cat: "Dairy", unit: "ml", pu: "pack", puq: 1000, cost: 42000, opening: 6000 },
  { key: "almondmilk", name: "Almond milk", cat: "Dairy", unit: "ml", pu: "pack", puq: 1000, cost: 55000, opening: 4000 },
  // Kitchen
  { key: "cheese", name: "Cheddar cheese", cat: "Dairy", unit: "g", pu: "pack", puq: 250, cost: 32000, opening: 2500 },
  { key: "cream", name: "Cooking cream", cat: "Dairy", unit: "ml", pu: "pack", puq: 1000, cost: 68000, opening: 8000 },
  { key: "parmesan", name: "Parmesan", cat: "Dairy", unit: "g", pu: "pack", puq: 250, cost: 95000, opening: 1500 },
  { key: "egg", name: "Egg", cat: "Kitchen", unit: "pcs", pu: "pack", puq: 30, cost: 58000, opening: 160 },
  { key: "oil", name: "Cooking oil", cat: "Kitchen", unit: "ml", pu: "bottle", puq: 2000, cost: 36000, opening: 16000 },
  { key: "fries", name: "Frozen fries", cat: "Kitchen", unit: "g", pu: "bag", puq: 1000, cost: 42000, opening: 20000 },
  { key: "bun", name: "Burger bun", cat: "Kitchen", unit: "pcs", pu: "pack", puq: 6, cost: 21000, opening: 80 },
  { key: "patty", name: "Beef patty", cat: "Kitchen", unit: "pcs", pu: "pack", puq: 10, cost: 120000, opening: 80 },
  { key: "spaghetti", name: "Spaghetti", cat: "Kitchen", unit: "g", pu: "pack", puq: 1000, cost: 32000, opening: 9000 },
  { key: "smokedbeef", name: "Smoked beef", cat: "Kitchen", unit: "g", pu: "pack", puq: 500, cost: 85000, opening: 3000 },
  { key: "chicken", name: "Chicken thigh", cat: "Kitchen", unit: "g", pu: "kg", puq: 1000, cost: 52000, opening: 15000 },
  { key: "dory", name: "Dory fillet", cat: "Kitchen", unit: "g", pu: "pack", puq: 1000, cost: 65000, opening: 14000 },
  { key: "potato", name: "Potato", cat: "Fresh produce", unit: "g", pu: "kg", puq: 1000, cost: 18000, opening: 12000 },
  { key: "lettuce", name: "Lettuce", cat: "Fresh produce", unit: "g", pu: "kg", puq: 1000, cost: 30000, opening: 1500 },
  { key: "bpsauce", name: "Black pepper sauce", cat: "Kitchen", unit: "ml", pu: "bottle", puq: 1000, cost: 45000, opening: 4000 },
];
const ASSETS = [
  { key: "cup", name: "Paper cup 12oz", unit: "pcs", pu: "sleeve", puq: 50, cost: 32500, opening: 600 },
  { key: "lid", name: "Plastic lid", unit: "pcs", pu: "sleeve", puq: 100, cost: 28000, opening: 700 },
  { key: "bag", name: "Paper bag", unit: "pcs", pu: "pack", puq: 100, cost: 65000, opening: 250 },
];
const PRODUCTS = [
  { key: "ksa", name: "Kopi Susu Aren", sku: "CP001", cat: "Coffee", station: "Bar", price: 28000, qty: [14, 22], desc: "Iced espresso with fresh milk and palm sugar" },
  { key: "americano", name: "Americano", sku: "CP002", cat: "Coffee", station: "Bar", price: 24000, qty: [6, 10], desc: "Double espresso over hot or iced water" },
  { key: "cappuccino", name: "Cappuccino", sku: "CP003", cat: "Coffee", station: "Bar", price: 30000, qty: [7, 12], desc: "Espresso with steamed milk and foam" },
  { key: "espresso", name: "Espresso", sku: "CP004", cat: "Coffee", station: "Bar", price: 18000, qty: [2, 4], desc: "Single origin double shot" },
  { key: "coldbrew", name: "Cold Brew", sku: "CP005", cat: "Coffee", station: "Bar", price: 27000, qty: [3, 5], desc: "Steeped for 16 hours, served over ice" },
  { key: "matchalatte", name: "Matcha Latte", sku: "CP006", cat: "Non-coffee", station: "Bar", price: 32000, qty: [5, 9], desc: "Whisked matcha with fresh milk" },
  { key: "lecitea", name: "Es Teh Leci", sku: "CP007", cat: "Non-coffee", station: "Bar", price: 22000, qty: [6, 10], desc: "Iced black tea with lychee" },
  { key: "tehtawar", name: "Teh Tawar Hangat", sku: "CP008", cat: "Non-coffee", station: "Bar", price: 12000, qty: [3, 6], desc: "Hot unsweetened tea" },
  { key: "croissant", name: "Croissant Butter", sku: "CP009", cat: "Pastry", station: "Kitchen", price: 25000, qty: [5, 9], desc: "Baked every morning" },
  { key: "burger", name: "Beef Burger", sku: "CP013", cat: "Main course", station: "Kitchen", price: 65000, qty: [3, 6], desc: "Beef patty, cheddar and lettuce in a toasted bun, with fries" },
  { key: "carbonara", name: "Spaghetti Carbonara", sku: "CP014", cat: "Main course", station: "Kitchen", price: 58000, qty: [3, 6], desc: "Creamy carbonara with smoked beef and parmesan" },
  { key: "chickensteak", name: "Chicken Steak", sku: "CP015", cat: "Main course", station: "Kitchen", price: 62000, qty: [3, 6], desc: "Grilled chicken thigh, mashed potato and black pepper sauce" },
  { key: "fishchips", name: "Fish and Chips", sku: "CP016", cat: "Main course", station: "Kitchen", price: 60000, qty: [3, 6], desc: "Battered dory fillet with fries" },
  { key: "bananabread", name: "Banana Bread", sku: "CP010", cat: "Pastry", station: "Kitchen", price: 23000, qty: [4, 8], desc: "One slice, baked in house" },
];

// Add-ons: not sold on their own; each carries its +price per drink (product_addons).
const ADDONS = [
  { key: "addoat", name: "Susu Oat", sku: "CP011", desc: "Swap the milk for oat milk", on: { ksa: 8000, cappuccino: 8000, matchalatte: 8000 } },
  { key: "addalmond", name: "Susu Almond", sku: "CP012", desc: "Swap the milk for almond milk", on: { ksa: 10000, cappuccino: 10000, matchalatte: 10000 } },
];

const itemRows = await ins("items", [
  ...INGREDIENTS.map((i) => ({
    name: i.name, type: "ingredient", brand: i.brand ?? null, category_id: cat[i.cat], unit: i.unit,
    purchase_unit: i.pu, purchase_unit_qty: i.puq, default_purchase_cost: i.cost, default_purchase_cost_unit: i.pu, ...stamp,
  })),
  ...ASSETS.map((i) => ({
    name: i.name, type: "supply", category_id: cat.Packaging, unit: i.unit, purchase_unit: i.pu, purchase_unit_qty: i.puq, ...stamp,
  })),
  { name: "Cold brew concentrate", type: "prep_item", unit: "ml", description: "Steeped overnight, keeps 5 days chilled", ...stamp },
  ...PRODUCTS.map((p) => ({
    name: p.name, type: "product", category_id: cat[p.cat], unit: "pcs", product_kind: "ala_carte", status: "active",
    is_sellable: true, sell_price: p.price, station: station[p.station], sku: p.sku, description: p.desc, ...stamp,
  })),
  ...ADDONS.map((a) => ({
    name: a.name, type: "product", category_id: cat["Add-on"], unit: "pcs", product_kind: "ala_carte", status: "active",
    is_sellable: false, is_addon: true, station: station.Bar, sku: a.sku, description: a.desc, ...stamp,
  })),
]);
const byName = Object.fromEntries(itemRows.map((r) => [r.name, r]));
/** key → item id */
const I = {};
for (const d of [...INGREDIENTS, ...ASSETS, ...PRODUCTS, ...ADDONS]) I[d.key] = byName[d.name].id;
I.concentrate = byName["Cold brew concentrate"].id;

// Product photos: scripts/demo-assets/products/<key>.jpg (free-licensed, see
// CREDITS.md there), uploaded to a fixed path per slug so a rerun overwrites
// them instead of leaving copies behind.
for (const p of [...PRODUCTS, ...ADDONS]) {
  const filePath = resolve(import.meta.dirname, "demo-assets/products", `${p.key}.jpg`);
  if (!existsSync(filePath)) continue;
  const file = readFileSync(filePath);
  const path = `demo/${SLUG}/${p.key}.jpg`;
  const { error: upErr } = await db.storage.from("product-images").upload(path, file, { contentType: "image/jpeg", upsert: true });
  if (upErr) fail(`upload ${path}`, upErr);
  // The file's mtime busts browser caches when the photo changes at the same path.
  const image_url = `${db.storage.from("product-images").getPublicUrl(path).data.publicUrl}?v=${Math.floor(statSync(filePath).mtimeMs)}`;
  const { error: imgErr } = await db.from("items").update({ image_url }).eq("id", I[p.key]);
  if (imgErr) fail(`image_url ${p.key}`, imgErr);
}

// Unit conversions: the purchase unit of each ingredient (the app mirrors it
// into item_unit_conversions), plus a nested one for milk bought by the karton.
const conversions = [
  ...INGREDIENTS.map((i) => ({ item_id: I[i.key], from_unit: i.pu, factor: i.puq, to_unit: i.unit, updated_by: AYU })),
  { item_id: I.milk, from_unit: "karton", factor: 12, to_unit: "pack", updated_by: AYU },
];
await ins("item_unit_conversions", conversions, "id");

// In-memory stock, used to write the ledger in time order.
const GROUPS = [{ g: 1, kg: 1000 }, { ml: 1, l: 1000 }];
const stock = new Map();
for (const d of [...INGREDIENTS, ...ASSETS]) {
  stock.set(I[d.key], {
    key: d.key, name: d.name, unit: d.unit, purchase_unit: d.pu, purchase_unit_qty: d.puq, on_hand: 0,
    convs: conversions.filter((c) => c.item_id === I[d.key]),
    purchases: [], last_cost: null,
  });
}
stock.set(I.concentrate, { key: "concentrate", name: "Cold brew concentrate", unit: "ml", on_hand: 0, convs: [], purchases: [], last_cost: null });

/** Port of convertToItemUnit() (src/lib/units.ts). */
function toBase(value, from, item, seen = new Set()) {
  if (from === item.unit) return value;
  const group = GROUPS.find((g) => from in g);
  if (group && item.unit in group) return (value * group[from]) / group[item.unit];
  if (seen.has(from)) return value;
  seen.add(from);
  const custom = item.convs.find((c) => c.from_unit === from);
  if (custom) return toBase(value * Number(custom.factor), custom.to_unit, item, seen);
  if (item.purchase_unit && from === item.purchase_unit && item.purchase_unit_qty) return value * item.purchase_unit_qty;
  return value;
}

const ledger = [];
/** Change an item's stock and queue the ledger row the app would write. */
function move(itemId, type, refId, delta, when, note, by) {
  const s = stock.get(itemId);
  s.on_hand = round4(s.on_hand + delta);
  if (s.on_hand < 0) throw new Error(`Seed data error: ${s.name} would go negative (${s.on_hand} ${s.unit}) on ${when}`);
  ledger.push({
    item_id: itemId, type, ref_id: refId, qty_delta: round4(delta), on_hand_after: s.on_hand, reserved_after: 0,
    note: note ?? null, created_at: when, created_by: by,
  });
}

// Suppliers
const supplierRows = await ins("suppliers", ["CV Sumber Kopi", "Toko Susu Segar", "UD Kemasan Jaya"].map((name) => ({ name, updated_by: AYU, created_at: SETUP_AT })));
const sup = Object.fromEntries(supplierRows.map((s) => [s.name, s.id]));
await ins("supplier_pics", [
  { supplier_id: sup["CV Sumber Kopi"], name: "Pak Hendra", whatsapp: "0812-0000-0021", updated_by: AYU },
  { supplier_id: sup["Toko Susu Segar"], name: "Bu Wati", whatsapp: "0812-0000-0022", updated_by: AYU },
  { supplier_id: sup["UD Kemasan Jaya"], name: "Pak Joko", whatsapp: "0812-0000-0023", updated_by: AYU },
], "id");
const SUPPLIER_OF = {
  beans: "CV Sumber Kopi", matcha: "CV Sumber Kopi", tea: "CV Sumber Kopi", palm: "CV Sumber Kopi", lychee: "CV Sumber Kopi",
  milk: "Toko Susu Segar", oatmilk: "Toko Susu Segar", almondmilk: "Toko Susu Segar", butter: "Toko Susu Segar", flour: "Toko Susu Segar", sugar: "Toko Susu Segar", banana: "Toko Susu Segar",
  cheese: "Toko Susu Segar", cream: "Toko Susu Segar", parmesan: "Toko Susu Segar", egg: "Toko Susu Segar",
  oil: "Toko Susu Segar", fries: "Toko Susu Segar", bun: "Toko Susu Segar", patty: "Toko Susu Segar",
  spaghetti: "Toko Susu Segar", smokedbeef: "Toko Susu Segar", chicken: "Toko Susu Segar", dory: "Toko Susu Segar",
  potato: "Toko Susu Segar", lettuce: "Toko Susu Segar", bpsauce: "Toko Susu Segar",
  cup: "UD Kemasan Jaya", lid: "UD Kemasan Jaya", bag: "UD Kemasan Jaya",
};
// Primary supplier first, then a second source for two items.
await ins("item_suppliers", Object.entries(SUPPLIER_OF).map(([k, s]) => ({ item_id: I[k], supplier_id: sup[s], is_primary: true, updated_by: AYU })), "item_id");
await ins("item_suppliers", [
  { item_id: I.sugar, supplier_id: sup["CV Sumber Kopi"], is_primary: false, updated_by: AYU },
  { item_id: I.milk, supplier_id: sup["CV Sumber Kopi"], is_primary: false, updated_by: AYU },
], "item_id");

// Recipes
const RECIPES = [
  { name: "Kopi Susu Aren", product: "ksa", station: "Bar", yield: 1, items: [["beans", 18, "g"], ["milk", 150, "ml"], ["palm", 30, "ml", [["sugar", 15, "g"]]]] },
  { name: "Americano", product: "americano", station: "Bar", yield: 1, items: [["beans", 18, "g"]] },
  { name: "Cappuccino", product: "cappuccino", station: "Bar", yield: 1, items: [["beans", 18, "g"], ["milk", 180, "ml"]] },
  { name: "Espresso", product: "espresso", station: "Bar", yield: 1, items: [["beans", 18, "g"]] },
  { name: "Cold Brew", product: "coldbrew", station: "Bar", yield: 1, items: [["concentrate", 120, "ml"]] },
  { name: "Matcha Latte", product: "matchalatte", station: "Bar", yield: 1, items: [["matcha", 6, "g"], ["milk", 200, "ml"], ["sugar", 10, "g"]] },
  { name: "Es Teh Leci", product: "lecitea", station: "Bar", yield: 1, items: [["tea", 4, "g"], ["lychee", 40, "ml"], ["sugar", 10, "g"]] },
  { name: "Croissant Butter", product: "croissant", station: "Kitchen", yield: 1, items: [["flour", 60, "g"], ["butter", 35, "g"], ["sugar", 5, "g"], ["milk", 20, "ml"]] },
  // One loaf = 8 slices.
  { name: "Banana Bread", product: "bananabread", station: "Kitchen", yield: 8, items: [["flour", 320, "g"], ["banana", 400, "g"], ["butter", 120, "g"], ["sugar", 120, "g"]] },
  { name: "Beef Burger", product: "burger", station: "Kitchen", yield: 1, items: [["bun", 1, "pcs"], ["patty", 1, "pcs"], ["cheese", 20, "g"], ["lettuce", 15, "g"], ["fries", 120, "g"], ["oil", 60, "ml"]] },
  { name: "Spaghetti Carbonara", product: "carbonara", station: "Kitchen", yield: 1, items: [["spaghetti", 120, "g"], ["smokedbeef", 40, "g"], ["cream", 100, "ml"], ["parmesan", 15, "g"], ["egg", 1, "pcs"]] },
  { name: "Chicken Steak", product: "chickensteak", station: "Kitchen", yield: 1, items: [["chicken", 200, "g"], ["potato", 150, "g"], ["butter", 10, "g"], ["milk", 30, "ml"], ["bpsauce", 50, "ml"], ["oil", 20, "ml"]] },
  { name: "Fish and Chips", product: "fishchips", station: "Kitchen", yield: 1, items: [["dory", 180, "g"], ["flour", 50, "g"], ["egg", 1, "pcs"], ["fries", 150, "g"], ["oil", 120, "ml"]] },
  // Add-ons: the milk that replaces the drink's fresh milk.
  { name: "Susu Oat", product: "addoat", station: "Bar", yield: 1, items: [["oatmilk", 150, "ml"]] },
  { name: "Susu Almond", product: "addalmond", station: "Bar", yield: 1, items: [["almondmilk", 150, "ml"]] },
  { name: "Cold brew concentrate", product: "concentrate", station: "Bar", yield: 2000, unit: "ml", wip: true, items: [["beans", 200, "g"]] },
];
const recipeByProduct = new Map();
for (const r of RECIPES) {
  const rec = await ins1("recipes", {
    name: r.name, recipe_type: r.wip ? "wip" : "product", station: station[r.station], product_id: I[r.product],
    yield_qty: r.yield, unit: r.unit ?? "pcs", updated_by: AYU, created_at: SETUP_AT,
  });
  for (const [key, quantity, unit, subs] of r.items) {
    const ri = await ins1("recipe_items", { recipe_id: rec.id, item_id: I[key], quantity, unit, created_at: SETUP_AT });
    if (subs) {
      await ins("recipe_item_substitutes", subs.map(([sk, q, u]) => ({ recipe_item_id: ri.id, item_id: I[sk], quantity: q, unit: u })), "id");
    }
  }
  recipeByProduct.set(I[r.product], { id: rec.id, ...r });
}

await ins("product_addons", ADDONS.flatMap((a) =>
  Object.entries(a.on).map(([product, price]) => ({ addon_id: I[a.key], product_id: I[product], price }))), "addon_id");

// Daily stock count: formula in effect and the closing-count template.
const formula = await ins1("daily_count_formulas", {
  effective_date: day(-30),
  attributes: [
    { key: "received", label: "Purchase", sign: "add" },
    { key: "rnd", label: "R&D", sign: "subtract" },
    { key: "waste", label: "Waste", sign: "subtract" },
  ],
  created_by: AYU, updated_by: AYU,
});
const DAILY_KEYS = ["beans", "milk", "palm", "matcha", "lychee", "concentrate"];
const template = await ins1("daily_count_templates", { name: "Closing count - Bar", created_by: AYU, updated_by: AYU });
await ins("daily_count_template_items", DAILY_KEYS.map((k) => ({ template_id: template.id, item_id: I[k] })), "id");

console.log("Seeded master data, items, recipes and suppliers.");

// ── 5. Stock story, in time order ────────────────────────────────────────────
const events = [];
const on = (when, run) => events.push({ when, run });
const soldByDate = new Map(); // date → Map(itemId → qty sold through recipes)
const counts = { purchases: [], stockCounts: [], dailyCounts: [], prs: {} };

async function nextAdjustmentNumber() {
  const { data, error } = await db.rpc("next_tenant_number", { p_tenant: T, p_name: "stock_adjustments" });
  if (error || data == null) fail("number the adjustment", error ?? "no number");
  return data;
}

/** A stock adjustment: one row per item sharing a batch id and number (lib/ops/stock-adjustment.ts). */
function adjustment(dayOffset, time, by, direction, reason, note, lines) {
  const date = day(dayOffset);
  const when = at(date, time);
  on(when, async () => {
    const batch_id = randomUUID();
    const number = await nextAdjustmentNumber();
    for (const [key, qty, unit] of lines) {
      const item = stock.get(I[key]);
      const row = await ins1("stock_adjustments", {
        item_id: I[key], direction, qty, unit, reason, note: note ?? null, batch_id, number,
        adjustment_date: date, created_by: by, updated_by: by, created_at: when,
      }, "id");
      const delta = toBase(qty, unit, item);
      move(I[key], direction === "in" ? "adjustment_in" : "adjustment_out", row.id, direction === "in" ? delta : -delta, when, note ? `${reason}: ${note}` : reason, by);
    }
  });
}

/** A purchase request with per-item status (lib/ops/purchase-requests.ts roll-up). */
function purchaseRequest(name, dayOffset, time, by, { supplier, note, status, reviewDelayH = 4, lines }) {
  const when = at(day(dayOffset), time);
  on(when, async () => {
    const reviewed = status !== "pending";
    const [h, m] = time.split(":").map(Number);
    const req = await ins1("purchase_requests", {
      status, note, supplier_id: supplier ? sup[supplier] : null, source: "web", created_by: by, updated_by: reviewed ? AYU : by,
      reviewed_by: reviewed ? AYU : null, reviewed_at: reviewed ? at(day(dayOffset), hm(h * 60 + m + reviewDelayH * 60)) : null, created_at: when,
    });
    await ins("purchase_request_items", lines.map(([key, qty, unit, itemStatus]) => {
      const s = stock.get(I[key]);
      return {
        request_id: req.id, item_id: I[key], qty, unit, available_snapshot: s.on_hand, available_unit: s.unit,
        status: itemStatus ?? status, supplier_id: sup[SUPPLIER_OF[key]], created_at: when,
      };
    }), "id");
    counts.prs[name] = { id: req.id, lines };
  });
}

/** A purchase: stock in, last and average cost (app/actions/purchasing.ts createPurchase). */
function purchase(dayOffset, time, by, { supplier, note, pr, lines }) {
  const date = day(dayOffset);
  const when = at(date, time);
  on(when, async () => {
    const p = await ins1("purchases", { transaction_date: date, note: note ?? null, supplier_id: sup[supplier], updated_by: by, created_at: when });
    const request = pr ? counts.prs[pr] : null;
    if (request) await ins("purchase_purchase_requests", { purchase_id: p.id, purchase_request_id: request.id }, "purchase_id");
    for (const [key, qty, unit, costPerUnit, rowNote] of lines) {
      const item = stock.get(I[key]);
      const asked = request?.lines.find((l) => l[0] === key);
      const costTotal = costPerUnit * qty;
      await ins("purchase_items", {
        purchase_id: p.id, item_id: I[key], qty_requested: asked ? asked[1] : null, requested_unit: asked ? asked[2] : null,
        qty_purchased: qty, unit, cost_per_unit: costPerUnit, cost_total: costTotal, row_note: rowNote ?? null, created_at: when,
      }, "id");
      const qtyBase = toBase(qty, unit, item);
      item.purchases.push({ costTotal, qtyBase });
      item.last_cost = costTotal / qtyBase;
      move(I[key], "purchase", p.id, qtyBase, when, rowNote ?? null, by);
    }
    counts.purchases.push(p.id);
  });
}

/** A prep order; completing it consumes ingredients and adds the yield (lib/ops/prep-orders.ts). */
function prepOrder(dayOffset, time, by, { batches, notes, completeAt, actualQty, variance }) {
  const date = day(dayOffset);
  const when = at(date, time);
  const recipe = recipeByProduct.get(I.concentrate);
  const needs = recipe.items.map(([key, q, unit]) => ({ key, qty: q * batches, unit }));
  let orderId;
  on(when, async () => {
    const order = await ins1("prep_orders", {
      recipe_id: recipe.id, product_id: I.concentrate, batch_count: batches, target_qty: recipe.yield * batches, unit: "ml",
      planned_date: date, notes: notes ?? null, status: "pending", created_by: by, updated_by: by, created_at: when,
    }, "id");
    orderId = order.id;
    await ins("prep_order_items", needs.map((n) => ({ prep_order_id: orderId, item_id: I[n.key], qty_needed: n.qty, unit: n.unit })), "id");
  });
  if (!completeAt) return;
  const doneAt = at(date, completeAt);
  on(doneAt, async () => {
    for (const n of needs) move(I[n.key], "prep_consumption", orderId, -toBase(n.qty, n.unit, stock.get(I[n.key])), doneAt, null, by);
    move(I.concentrate, "prep_output", orderId, actualQty, doneAt, null, by);
    await upd("prep_orders", { status: "completed", qty_to_prep: actualQty, yield_variance_reason: variance ?? null, completed_at: doneAt, updated_by: by }, { id: orderId });
  });
}

/** A sales entry with items, payments and recipe consumption (app/actions/sales.ts + lib/sales-stock.ts). */
function salesEntry(dayOffset, time, by, { shift, discount = 0, cashShare, notes, scale = 1 }) {
  const date = day(dayOffset);
  const when = at(date, time);
  on(when, async () => {
    const lines = PRODUCTS.map((p) => ({ product: p, qty: Math.max(1, Math.round(randInt(p.qty[0], p.qty[1]) * scale)) }));
    const gross = lines.reduce((s, l) => s + l.qty * l.product.price, 0);
    const disc = Math.min(discount, gross);
    const service = Math.round(gross * 0.05);
    const tax = Math.round((gross - disc + service) * 0.1);
    const net = gross - disc + service + tax;
    const entry = await ins1("sales_entries", {
      entry_date: date, shift, notes: notes ?? null, gross_sales: gross, total_discount: disc, service_charge: service,
      tax_total: tax, net_sales: net, created_by: by, updated_by: by, created_at: when,
    }, "id");
    const cash = Math.round((net * cashShare) / 1000) * 1000;
    await ins("sales_entry_payments", [
      { entry_id: entry.id, method: "Cash", amount: cash, created_at: when },
      { entry_id: entry.id, method: "QRIS", amount: net - cash, created_at: when },
    ], "id");
    await ins("sales_entry_items", lines.map((l) => ({ entry_id: entry.id, product_id: I[l.product.key], qty: l.qty, unit: "pcs" })), "id");

    const deductions = new Map();
    for (const l of lines) {
      const recipe = recipeByProduct.get(I[l.product.key]);
      if (!recipe) continue; // no recipe, no stock effect
      for (const [key, quantity, unit] of recipe.items) {
        const need = (toBase(quantity, unit, stock.get(I[key])) / recipe.yield) * l.qty;
        deductions.set(I[key], (deductions.get(I[key]) ?? 0) + need);
      }
    }
    const sold = soldByDate.get(date) ?? new Map();
    for (const [itemId, total] of deductions) {
      move(itemId, "sales_consumption", entry.id, -total, when, `Sales entry ${date}`, by);
      sold.set(itemId, round4((sold.get(itemId) ?? 0) + total));
    }
    soldByDate.set(date, sold);
  });
}

/**
 * A stock count: counted becomes on hand (app/actions/stock.ts finishStockCount).
 * `complete: false` leaves it in progress (no stock moves).
 */
function stockCount(dayOffset, startTime, endTime, by, { note, lines, complete = true }) {
  const date = day(dayOffset);
  const startAt = at(date, startTime);
  const endAt = at(date, endTime);
  let countId;
  let rows;
  on(startAt, async () => {
    const c = await ins1("stock_counts", { count_date: date, note: note ?? null, status: "counting", created_by: by, started_at: startAt, started_by: by, updated_by: by, created_at: startAt }, "id");
    countId = c.id;
    rows = lines.map(([key, diff, lineNote]) => {
      const s = stock.get(I[key]);
      const counted = Math.max(0, Math.round(s.on_hand + diff));
      const split = s.purchase_unit_qty
        ? { unopened_qty: Math.floor(counted / s.purchase_unit_qty), unopened_unit: s.purchase_unit, in_use_qty: counted % s.purchase_unit_qty, in_use_unit: s.unit }
        : {};
      return { count_id: countId, item_id: I[key], qty_system: s.on_hand, qty_counted: counted, unit: s.unit, note: lineNote ?? null, ...split };
    });
    await ins("stock_count_items", rows, "id");
  });
  if (!complete) return;
  on(endAt, async () => {
    for (const r of rows) {
      const s = stock.get(r.item_id);
      move(r.item_id, "count_adjustment", countId, r.qty_counted - s.on_hand, endAt, r.note ?? note ?? null, by);
    }
    await upd("stock_counts", { status: "completed", completed_at: endAt, completed_by: by, updated_by: by }, { id: countId });
    counts.stockCounts.push(countId);
  });
}

/** A daily stock count from the Bar template (app/actions/daily-stock.ts). */
function dailyCount(dayOffset, startTime, endTime, by, { note, lines = {}, complete = true }) {
  const date = day(dayOffset);
  const startAt = at(date, startTime);
  const endAt = at(date, endTime);
  let countId;
  let rows;
  on(startAt, async () => {
    const c = await ins1("daily_stock_counts", {
      count_date: date, note: note ?? null, status: "counting", formula_id: formula.id, created_by: by, started_at: startAt,
      started_by: by, updated_by: by, created_at: startAt,
    }, "id");
    countId = c.id;
    const sold = soldByDate.get(date) ?? new Map();
    rows = DAILY_KEYS.map((key, i) => {
      const s = stock.get(I[key]);
      const soldQty = sold.get(I[key]) ?? 0;
      const line = lines[key] ?? {};
      const waste = line.waste ?? 0;
      const expected = s.on_hand - waste; // opening − sold − waste
      // An open count leaves its last two lines uncounted.
      const counted = !complete && i >= DAILY_KEYS.length - 2 ? null : Math.max(0, Math.round(expected + (line.diff ?? 0)));
      return {
        count_id: countId, item_id: I[key], unit: s.unit, opening_qty: round4(s.on_hand + soldQty), sold_qty: soldQty,
        adjustments: waste ? { waste } : {}, counted_qty: counted, counted_unit: counted == null ? null : s.unit,
        counted_input_qty: counted, variance_note: line.note ?? null,
      };
    });
    await ins("daily_stock_count_items", rows, "id");
    counts.dailyCounts.push(countId);
  });
  if (!complete) return;
  on(endAt, async () => {
    for (const r of rows) {
      const s = stock.get(r.item_id);
      move(r.item_id, "daily_count_adjustment", countId, r.counted_qty - s.on_hand, endAt, r.variance_note ?? note ?? null, by);
    }
    await upd("daily_stock_counts", { status: "completed", completed_at: endAt, completed_by: by, updated_by: by }, { id: countId });
  });
}

// Opening stock, then two and a half weeks of trading.
adjustment(-16, "08:00", AYU, "in", "Initial stock", "Opening balance when we moved to Superp",
  [...INGREDIENTS, ...ASSETS].map((d) => [d.key, d.opening, d.unit]));

purchaseRequest("pr1", -14, "09:10", BIMA, {
  supplier: "CV Sumber Kopi", note: "Monthly coffee and syrup order", status: "approved",
  lines: [["beans", 8, "bag"], ["matcha", 2, "pack"], ["tea", 2, "pack"], ["palm", 8, "bottle"], ["lychee", 4, "bottle"]],
});
adjustment(-13, "16:20", BIMA, "out", "Wastage / spoilage", "Milk pack leaked in the chiller", [["milk", 1, "pack"]]);
purchase(-12, "10:30", BIMA, {
  supplier: "CV Sumber Kopi", note: "Delivered by Pak Hendra, invoice checked", pr: "pr1",
  lines: [["beans", 8, "bag", 282000], ["matcha", 2, "pack", 210000], ["tea", 2, "pack", 38500], ["palm", 8, "bottle", 47500], ["lychee", 4, "bottle", 55000, "One bottle swapped, seal was broken"]],
});
prepOrder(-11, "08:30", BIMA, { batches: 3, notes: "Stock up before the weekend", completeAt: "11:05", actualQty: 5850, variance: "Some loss in the filter" });
adjustment(-11, "15:00", AYU, "out", "Sample / testing", "Menu trial for the matcha series", [["matcha", 30, "g"], ["milk", 500, "ml"]]);

// Sales: one recap a day, two on the busier days.
const SALES_PLAN = [
  [-10, [["21:30", "Full day", 0.55, 0]]],
  [-9, [["21:35", "Full day", 0.5, 25000]]],
  [-8, [["21:30", "Full day", 0.45, 0]]],
  [-7, [["21:40", "Full day", 0.4, 0]]],
  [-6, [["15:15", "Morning", 0.5, 0, 0.55], ["21:45", "Evening", 0.35, 40000, 0.6]]],
  [-5, [["21:30", "Full day", 0.45, 0]]],
  [-4, [["21:30", "Full day", 0.5, 15000]]],
  [-3, [["21:35", "Full day", 0.4, 0]]],
  [-2, [["15:10", "Morning", 0.45, 0, 0.55], ["21:30", "Evening", 0.4, 30000, 0.6]]],
  [-1, [["21:30", "Full day", 0.5, 0]]],
];
let salesTurn = 0;
for (const [offset, entries] of SALES_PLAN) {
  for (const [time, shift, cashShare, discount, scale] of entries) {
    salesEntry(offset, time, salesTurn++ % 3 === 0 ? AYU : BIMA, {
      shift, cashShare, discount, scale: scale ?? 1,
      notes: discount ? "Discount: loyalty stamp cards redeemed" : null,
    });
  }
}

adjustment(-9, "13:10", BIMA, "out", "Wastage / spoilage", "Tray dropped during the lunch rush", [["cup", 12, "pcs"], ["lid", 12, "pcs"]]);
stockCount(-8, "09:30", "10:15", BIMA, {
  note: "Weekly count: bar storage",
  lines: [["beans", -45], ["milk", -180, "One pack opened and not logged"], ["palm", -60], ["matcha", 0], ["tea", -8]],
});
purchaseRequest("pr2", -8, "11:00", BIMA, {
  supplier: "Toko Susu Segar", note: "Dairy and baking supplies for next week", status: "approved",
  lines: [["milk", 5, "karton"], ["butter", 6, "pack"], ["flour", 10, "bag"], ["sugar", 3, "bag"], ["banana", 4, "kg"], ["matcha", 1, "pack", "rejected"]],
});
purchase(-7, "09:00", BIMA, {
  supplier: "Toko Susu Segar", note: "Morning delivery", pr: "pr2",
  lines: [["milk", 5, "karton", 228000], ["butter", 6, "pack", 61500], ["flour", 10, "bag", 14500], ["sugar", 3, "bag", 16500], ["banana", 4, "kg", 21000, "Riper than usual, use first"]],
});
adjustment(-6, "10:40", AYU, "in", "Correction", "Unrecorded delivery found in the dry store", [["sugar", 1, "bag"]]);
purchaseRequest("pr3", -5, "14:00", BIMA, {
  supplier: "CV Sumber Kopi", note: "Extra beans for the weekend promo", status: "rejected",
  lines: [["beans", 6, "bag"], ["palm", 4, "bottle"]],
});
adjustment(-5, "17:30", BIMA, "out", "Expired", "Past best-before date", [["butter", 250, "g"], ["banana", 400, "g"]]);
dailyCount(-5, "21:50", "22:10", BIMA, { lines: { beans: { diff: -20 }, milk: { waste: 200, diff: 0, note: "Steamed milk thrown out at closing" }, palm: { diff: -15 } } });
prepOrder(-4, "08:15", BIMA, { batches: 2, completeAt: "10:40", actualQty: 4000 });
dailyCount(-4, "21:50", "22:05", BIMA, { lines: { beans: { diff: -12 }, matcha: { diff: -4 }, concentrate: { diff: -60, note: "Spilled while refilling the tap" } } });
purchase(-3, "11:00", AYU, {
  supplier: "UD Kemasan Jaya", note: "Bought directly at the shop, paid cash",
  lines: [["cup", 10, "sleeve", 32500], ["lid", 5, "sleeve", 28000], ["bag", 2, "pack", 64000]],
});
adjustment(-3, "16:00", BIMA, "out", "Wastage / spoilage", "Syrup bottle knocked over at the bar", [["palm", 120, "ml"]]);
dailyCount(-3, "21:55", "22:10", AYU, { lines: { milk: { diff: -90 }, lychee: { diff: -25 } } });
stockCount(-2, "09:00", "09:50", AYU, {
  note: "Weekly count: kitchen and packaging",
  lines: [["flour", -110, "Bag torn at the bottom"], ["butter", -35], ["sugar", 0], ["banana", -150, "Bruised, thrown away"], ["lychee", 0], ["cup", -6]],
});
dailyCount(-2, "21:50", "22:05", BIMA, { lines: { beans: { diff: -18 }, milk: { waste: 150, diff: -40 }, palm: { diff: 0 } } });
adjustment(-1, "14:00", BIMA, "out", "Wastage / spoilage", "Burnt banana bread batch", [["flour", 320, "g"], ["butter", 120, "g"], ["banana", 400, "g"], ["sugar", 120, "g"]]);
purchaseRequest("pr4", -1, "17:00", BIMA, {
  supplier: "CV Sumber Kopi", note: "Running low after the weekend", status: "pending",
  lines: [["beans", 6, "bag"], ["palm", 4, "bottle"], ["tea", 1, "pack"]],
});
dailyCount(-1, "21:50", "22:05", BIMA, { note: "Still counting the chiller", complete: false, lines: { beans: { diff: -10 }, milk: { diff: -60 } } });
prepOrder(0, "07:45", BIMA, { batches: 2, notes: "For tomorrow, steep overnight" });
// Still in progress, for the "continue counting" help shot (#10003).
stockCount(0, "08:30", "09:00", BIMA, {
  note: "Monthly count: bar",
  complete: false,
  lines: [["beans", -30], ["milk", -120], ["palm", 0], ["matcha", -5]],
});

events.sort((a, b) => (a.when < b.when ? -1 : a.when > b.when ? 1 : 0));
for (const e of events) await e.run();

// Write the ledger, then the resulting stock and costs on each item.
await ins("stock_ledger", ledger, "id");
for (const [itemId, s] of stock) {
  const patch = { on_hand: s.on_hand, updated_by: AYU };
  if (s.purchases.length) {
    patch.last_purchase_cost = s.last_cost;
    patch.avg_purchase_cost = s.purchases.reduce((a, p) => a + p.costTotal, 0) / s.purchases.reduce((a, p) => a + p.qtyBase, 0);
  }
  await upd("items", patch, { id: itemId });
}

// A short thread on the latest stock count.
if (counts.stockCounts.length) {
  const countId = counts.stockCounts[counts.stockCounts.length - 1];
  const first = await ins1("record_comments", {
    record_type: "stock_count", record_id: countId, author_id: BIMA, created_at: at(day(-2), "10:05"),
    body: "Flour is short because one bag tore. I moved the rest into a sealed tub.",
  }, "id");
  await ins("record_comments", {
    record_type: "stock_count", record_id: countId, parent_id: first.id, author_id: AYU, created_at: at(day(-2), "10:30"),
    body: "Thanks. Please ask the supplier to double-bag the next delivery.",
  }, "id");
}
console.log("Seeded purchasing, stock and sales.");

// ── 6. HR master data ────────────────────────────────────────────────────────
const hrStamp = { updated_by: AYU };
const deptRows = await ins("departments", ["Bar", "Kitchen", "Floor"].map((name) => ({ name, ...hrStamp })));
const dept = Object.fromEntries(deptRows.map((d) => [d.name, d.id]));
const posRows = await ins("job_positions", [
  { name: "Barista", department_id: dept.Bar, accepting_applications: true },
  { name: "Cook", department_id: dept.Kitchen, accepting_applications: false },
  { name: "Cashier", department_id: dept.Floor, accepting_applications: true },
  { name: "Store Manager", department_id: dept.Floor, accepting_applications: false },
].map((p) => ({ ...p, ...hrStamp })));
const pos = Object.fromEntries(posRows.map((p) => [p.name, p.id]));
const levelRows = await ins("job_levels", [["Staff", 1], ["Senior staff", 2], ["Supervisor", 3]].map(([name, sort_order]) => ({ name, sort_order, ...hrStamp })));
const level = Object.fromEntries(levelRows.map((l) => [l.name, l.id]));
const typeRows = await put("employment_statuses", ["Permanent", "Contract", "Probation"].map((name) => ({ name, ...hrStamp })), "name");
const empType = Object.fromEntries(typeRows.map((t) => [t.name, t.id]));

// Payroll: settings, components and the overtime rate.
const PAYROLL = { cutoff_start_day: 21, cutoff_end_day: 20, payday: 27, deduct_absence_from_salary: true };
const ATT = { late_grace_minutes: 10, working_days_per_week: 6 };
const RULES_FROM = monthsAgo(6, 1);
await upd("payroll_settings", { ...PAYROLL, updated_by: AYU }, {});
await ins("payroll_settings_versions", { effective_date: RULES_FROM, ...PAYROLL, daily_allowance_by_attendance: true, created_by: AYU }, "id");
await upd("attendance_settings", { ...ATT, early_leave_grace_minutes: 10, late_tolerance_direction: "after", updated_by: AYU }, {});

const compRows = await ins("allowances", [
  { name: "Meal allowance", type: "earning" },
  { name: "Transport allowance", type: "earning" },
  { name: "Late penalty", type: "deduction" },
].map((c) => ({ ...c, ...hrStamp })));
const comp = Object.fromEntries(compRows.map((c) => [c.name, c.id]));
const LATE_RATE = 20000;
await ins("payroll_component_versions", [
  { component_id: comp["Meal allowance"], effective_date: RULES_FROM, created_by: AYU },
  { component_id: comp["Transport allowance"], effective_date: RULES_FROM, created_by: AYU },
  { component_id: comp["Late penalty"], effective_date: RULES_FROM, formula_basis: "late_days", formula_rate: LATE_RATE, created_by: AYU },
], "id");
const components = {
  [comp["Meal allowance"]]: { name: "Meal allowance", type: "earning", formula: null },
  [comp["Transport allowance"]]: { name: "Transport allowance", type: "earning", formula: null },
  [comp["Late penalty"]]: { name: "Late penalty", type: "deduction", formula: { basis: "late_days", rate: LATE_RATE } },
};
const OVERTIME = { amount_per_hour: 25000, cap_hours: true, max_hours_per_day: 4 };
const otComp = await ins1("overtime_compensations", { name: "Standard overtime", ...hrStamp });
await ins("overtime_compensation_versions", { compensation_id: otComp.id, effective_date: RULES_FROM, ...OVERTIME, created_by: AYU }, "id");

// Crew
const allowancesFor = (transport) => [
  { allowance_id: comp["Meal allowance"], amount: 25000, rate_unit: "day", per_attendance: true },
  { allowance_id: comp["Transport allowance"], amount: transport, rate_unit: "month" },
  { allowance_id: comp["Late penalty"], amount: 0 },
];
const AGUS_LAST_DAY = monthsAgo(1, 15);
const CREW = [
  { key: "rina", name: "Rina Kartika", position: "Barista", dept: "Bar", level: "Senior staff", type: "Permanent", join: monthsAgo(20, 10), salary: 4800000, transport: 300000, gender: "female", birth: "1998-04-12", marital: "single", address: "Jl. Melati No. 5, Jakarta Selatan" },
  { key: "budi", name: "Budi Santoso", position: "Cook", dept: "Kitchen", level: "Senior staff", type: "Permanent", join: monthsAgo(16, 3), salary: 4600000, transport: 300000, gender: "male", birth: "1994-09-02", marital: "married", address: "Jl. Kenanga No. 18, Depok" },
  { key: "sari", name: "Sari Dewi", position: "Cashier", dept: "Floor", level: "Staff", type: "Contract", join: monthsAgo(11, 17), salary: 4300000, transport: 300000, gender: "female", birth: "2000-01-25", marital: "single", address: "Jl. Anggrek No. 7, Jakarta Timur" },
  { key: "dimas", name: "Dimas Pratama", position: "Barista", dept: "Bar", level: "Staff", type: "Contract", join: monthsAgo(5, 5), salary: 4200000, transport: 300000, gender: "male", birth: "2001-07-19", marital: "single", address: "Jl. Cempaka No. 22, Tangerang Selatan" },
  { key: "putri", name: "Putri Anjani", position: "Store Manager", dept: "Floor", level: "Supervisor", type: "Permanent", join: monthsAgo(26, 1), salary: 7500000, transport: 500000, gender: "female", birth: "1992-11-08", marital: "married", address: "Jl. Flamboyan No. 3, Jakarta Selatan" },
  { key: "agus", name: "Agus Wijaya", position: "Cook", dept: "Kitchen", level: "Staff", type: "Contract", join: monthsAgo(14, 12), salary: 4400000, transport: 300000, gender: "male", birth: "1996-03-30", marital: "married", address: "Jl. Dahlia No. 9, Bekasi", lastDay: AGUS_LAST_DAY },
];
const empRows = await ins("employees", CREW.map((c, i) => ({
  name: c.name,
  email: `${c.key}@centralperk.example`,
  phone: `0812-0000-00${11 + i}`,
  birthdate: c.birth, gender: c.gender, marital_status: c.marital, address: c.address,
  department_id: dept[c.dept], job_position_id: pos[c.position], job_level_id: level[c.level], employment_status_id: empType[c.type],
  join_date: c.join, termination_date: c.lastDay ?? null, last_day: c.lastDay ?? null,
  basic_salary: c.salary, salary_unit: "month", allowances: allowancesFor(c.transport),
  updated_by: AYU, created_at: at(c.join, "09:00"),
})));
const E = {};
for (const c of CREW) {
  const row = empRows.find((r) => r.name === c.name);
  c.id = row.id;
  c.allowances = row.allowances;
  E[c.key] = row.id;
}

// Rina's crew login, linked to her crew record.
const RINA_USER = await createLogin({ email: "rina-crew@central-perk.local", fullName: "Rina Kartika", role: "crew" });
await upd("employees", { user_id: RINA_USER, updated_by: AYU }, { id: E.rina });

// Shifts and roster
const shiftRows = await put("shifts", [
  { name: "Morning", start_time: "07:00", end_time: "15:00", break_minutes: 60 },
  { name: "Evening", start_time: "14:00", end_time: "22:00", break_minutes: 60 },
  { name: "Day off", start_time: null, end_time: null, break_minutes: 0 },
].map((s) => ({ ...s, ...hrStamp })), "name");
const SHIFT = { M: shiftRows.find((s) => s.name === "Morning"), E: shiftRows.find((s) => s.name === "Evening"), O: shiftRows.find((s) => s.name === "Day off") };

// The payroll period that just closed; attendance covers it and everything since.
const anchorNow = currentPeriodAnchor(TODAY, PAYROLL.cutoff_start_day, PAYROLL.cutoff_end_day);
const anchorLast = new Date(Date.UTC(anchorNow.year, anchorNow.month - 1, 1));
const RUN = { year: anchorLast.getUTCFullYear(), month: anchorLast.getUTCMonth() };
const period = payrollPeriod(RUN.year, RUN.month, PAYROLL.cutoff_start_day, PAYROLL.cutoff_end_day);
const MONTH_START = `${TODAY.slice(0, 8)}01`;

// Weekly patterns, Monday first. The earlier roster includes Agus; the one
// effective from the start of this month is the current team.
const ROSTERS = [
  {
    name: "Opening roster", effective: period.start < MONTH_START ? period.start : addDays(MONTH_START, -31), created: at(addDays(period.start, -3), "10:00"),
    cells: { rina: "OMMMMMM", dimas: "EOEEEEE", budi: "MMOMMMM", agus: "EEEOEEE", sari: "MMMEOEE", putri: "MMMMMMO" },
  },
  {
    name: `Roster from ${new Date(`${MONTH_START}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}`,
    effective: MONTH_START, created: at(addDays(MONTH_START, -4), "16:00"),
    cells: { rina: "OMMMMMM", dimas: "EOEEEEE", budi: "MMOEEMM", sari: "MMMEOEE", putri: "MMMMMMO" },
  },
];
for (const r of ROSTERS) {
  const p = await ins1("roster_patterns", { name: r.name, effective_date: r.effective, created_by: AYU, updated_by: AYU, updated_at: r.created, created_at: r.created }, "id");
  r.id = p.id;
  await ins("roster_shifts", Object.entries(r.cells).flatMap(([key, week]) =>
    [...week].map((code, weekday) => ({ pattern_id: p.id, employee_id: E[key], weekday, shift_id: SHIFT[code].id }))), "id");
  await ins("roster_pattern_logs", { pattern_id: p.id, actor_id: AYU, action: "created", changes: [], created_at: r.created }, "id");
}
// Generate the schedule with the app's own function, oldest pattern first.
for (const r of ROSTERS) {
  const { error } = await db.rpc("apply_roster_pattern", { p_pattern: r.id });
  if (error) fail("apply_roster_pattern", error);
}

/** The shift code a crew is rostered on for a date ("M", "E", "O" or null). */
function rosterCode(crew, date) {
  if (date < crew.join || (crew.lastDay && date > crew.lastDay)) return null;
  const roster = date >= ROSTERS[1].effective ? ROSTERS[1] : ROSTERS[0];
  if (date < roster.effective) return null;
  return roster.cells[crew.key]?.[weekdayOf(date)] ?? null;
}
/** The latest working day on or before `date` for a crew. */
function workingDayOnOrBefore(crew, date) {
  for (let i = 0; i < 7; i++) {
    const d = addDays(date, -i);
    const code = rosterCode(crew, d);
    if (code === "M" || code === "E") return d;
  }
  return date;
}

// Attendance: from the start of the closed payroll period up to yesterday.
const crewOf = (key) => CREW.find((c) => c.key === key);
const ABSENT = new Map([
  [`budi|${workingDayOnOrBefore(crewOf("budi"), day(-6))}`, "Sick, no doctor's note"],
  [`dimas|${workingDayOnOrBefore(crewOf("dimas"), addDays(period.end, -5))}`, "No show, did not answer calls"],
]);
const FORCED_LATE = new Set([
  `dimas|${workingDayOnOrBefore(crewOf("dimas"), day(-3))}`,
  `sari|${workingDayOnOrBefore(crewOf("sari"), day(-9))}`,
  `rina|${workingDayOnOrBefore(crewOf("rina"), addDays(period.end, -8))}`,
]);
const attendance = [];
const attStart = period.start < day(-14) ? period.start : day(-14);
for (let date = attStart; date < TODAY; date = addDays(date, 1)) {
  for (const c of CREW) {
    const code = rosterCode(c, date);
    if (code !== "M" && code !== "E") continue; // day off: no attendance record
    const shift = SHIFT[code];
    const key = `${c.key}|${date}`;
    const base = { employee_id: c.id, shift_id: shift.id, work_date: date, source: "mobile", created_at: at(date, "06:00") };
    if (ABSENT.has(key)) {
      attendance.push({ ...base, clock_in: null, clock_out: null, break_minutes: 0, breaks: [], note: ABSENT.get(key), source: "web", created_by: AYU, updated_by: AYU });
      continue;
    }
    const start = toMin(shift.start_time);
    const end = toMin(shift.end_time);
    const late = FORCED_LATE.has(key) || rnd() < 0.05;
    const clockIn = late ? start + randInt(14, 38) : start + randInt(-14, 6);
    const breakStart = start + randInt(235, 265);
    attendance.push({
      ...base, clock_in: hm(clockIn), clock_out: hm(end + randInt(0, 18)), break_minutes: 60,
      breaks: [{ start: hm(breakStart), end: hm(breakStart + 60) }], note: null,
    });
  }
}
// Today: the morning shift has clocked in.
for (const c of CREW) {
  if (rosterCode(c, TODAY) !== "M") continue;
  attendance.push({
    employee_id: c.id, shift_id: SHIFT.M.id, work_date: TODAY, source: "mobile", created_at: at(TODAY, "06:55"),
    clock_in: hm(toMin("07:00") + randInt(-12, 4)), clock_out: null, break_minutes: 0, breaks: [], note: null,
  });
}
await ins("attendance", attendance, "id");

// Overtime requests
const otApprovedDate = addDays(period.end, -2);
const overtimeRows = [
  { key: "rina", date: otApprovedDate, in: "15:00", out: "17:00", status: "approved", reason: "Covered the bar during the weekend rush" },
  { key: "sari", date: day(-3), in: "22:00", out: "23:30", status: "approved", reason: "Closing cash count took longer than usual" },
  { key: "dimas", date: day(-1), in: "22:00", out: "23:30", status: "pending", reason: "Stayed for the stock take after closing" },
  { key: "budi", date: day(-4), in: "15:00", out: "16:00", status: "rejected", reason: "Deep cleaning the kitchen, not agreed beforehand" },
].map((o) => {
  const reviewed = o.status !== "pending";
  return {
    employee_id: E[o.key], work_date: o.date, clock_in: o.in, clock_out: o.out, break_minutes: 0, breaks: [],
    hours: Math.round(((toMin(o.out) - toMin(o.in)) / 60) * 100) / 100, reason: o.reason, reason_in: o.reason, status: o.status,
    source: "manual", requested_by: AYU, reviewed_by: reviewed ? AYU : null, reviewed_at: reviewed ? at(addDays(o.date, 1), "09:30") : null,
    created_at: at(o.date, "23:40"),
  };
});
await ins("overtime_requests", overtimeRows, "id");

// Payroll run for the closed period, computed the way runPayroll() does.
const payday = isoOf(clampDay(RUN.year, RUN.month, PAYROLL.payday));
const bonus = { employee_id: E.putri, label: "Performance bonus", type: "earning", amount: 250000, rate_unit: "month", per_attendance: false };
await ins("payroll_adjustments", { anchor_year: RUN.year, anchor_month: RUN.month, ...bonus, allowance_id: null, created_by: AYU, created_at: at(period.end, "16:00") }, "id");
const run = await ins1("payroll_runs", {
  anchor_year: RUN.year, anchor_month: RUN.month, period_start: period.start, period_end: period.end, payday,
  status: "finalized", sent_at: payday <= TODAY ? at(payday, "10:00") : null, created_by: AYU, updated_by: AYU,
  created_at: at(addDays(period.end, 2), "14:00"),
}, "id");
const shiftById = new Map(shiftRows.map((s) => [s.id, s]));
const fullPeriodDays = daysInclusive(period.start, period.end);
let payslipCount = 0;
for (const c of CREW) {
  const employed = c.join <= period.end && (!c.lastDay || c.lastDay >= period.start);
  if (!employed) continue;
  const effStart = c.join > period.start ? c.join : period.start;
  const effEnd = c.lastDay && c.lastDay < period.end ? c.lastDay : period.end;
  const result = computePayslip({
    period: { start: effStart, end: effEnd },
    fullPeriodDays,
    employee: { basic_salary: c.salary, allowances: c.allowances },
    attendance: attendance.filter((a) => a.employee_id === c.id).map((a) => ({ ...a, shift: shiftById.get(a.shift_id) })),
    overtimeEntries: overtimeRows.filter((o) => o.employee_id === c.id && o.status === "approved").map((o) => ({ work_date: o.work_date, hours: o.hours })),
    settings: { ...PAYROLL, ...ATT },
    overtime: OVERTIME,
    components,
    adjustments: c.key === "putri" ? [bonus] : [],
  });
  const slip = await ins1("payslips", {
    run_id: run.id, employee_id: c.id, working_days: result.working_days, present_days: result.present_days,
    absent_days: result.absent_days, day_off_days: result.day_off_days, overtime_hours: result.overtime_hours,
    overtime_compensation_id: result.overtime_hours > 0 ? otComp.id : null, earnings_total: result.earnings_total,
    deductions_total: result.deductions_total, thp: result.thp, updated_by: AYU, created_at: at(addDays(period.end, 2), "14:00"),
  }, "id");
  await ins("payslip_lines", result.lines.map((l, i) => ({ payslip_id: slip.id, kind: l.kind, label: l.label, detail: l.detail, amount: l.amount, sort: i })), "id");
  payslipCount++;
}
console.log(`Seeded HR: crew, roster, attendance, overtime and a payroll run (${period.start} to ${period.end}, ${payslipCount} payslips).`);

// ── 7. Recruitment ───────────────────────────────────────────────────────────
const CANDIDATES = [
  {
    name: "Nadia Putri", position: "Barista", stage: "applied", appliedDays: -1, phone: "0812-0000-0101", birthPlace: "Bandung", birthDate: "2002-05-14",
    domicile: "Kebayoran Baru, Jakarta Selatan", height: 160, fresh: true, exp: [], salary: 4200000, working: "not_working", notice: "", join: "Next week",
    cover: "I finished a barista course this year and would love to start my first cafe job.",
  },
  {
    name: "Fajar Nugroho", position: "Barista", stage: "screening", appliedDays: -4, phone: "0812-0000-0102", birthPlace: "Yogyakarta", birthDate: "1999-08-21",
    domicile: "Tebet, Jakarta Selatan", height: 172, fresh: false, salary: 4800000, working: "working", notice: "2 weeks", join: "In two weeks",
    exp: [{ period: "2022 - 2025", place: "Kedai Kopi Lentera", position: "Barista", jobdesk: "Espresso bar, manual brew, opening shift" }],
    cover: "Three years behind the bar, comfortable with busy mornings.",
  },
  {
    name: "Indah Permata", position: "Cashier", stage: "interview", appliedDays: -7, phone: "0812-0000-0103", birthPlace: "Bogor", birthDate: "2000-12-03",
    domicile: "Pasar Minggu, Jakarta Selatan", height: 158, fresh: false, salary: 4400000, working: "working", notice: "1 month", join: "Start of next month",
    exp: [
      { period: "2021 - 2023", place: "Warung Roti Pagi", position: "Cashier", jobdesk: "Cashier and daily cash report" },
      { period: "2023 - sekarang", place: "Toko Buku Halaman", position: "Senior cashier", jobdesk: "Closing reports, training new cashiers" },
    ],
    cover: "Looking for a workplace closer to home with a regular schedule.",
  },
  {
    name: "Rizky Maulana", position: "Barista", stage: "offer", appliedDays: -11, phone: "0812-0000-0104", birthPlace: "Surabaya", birthDate: "1997-02-17",
    domicile: "Cilandak, Jakarta Selatan", height: 175, fresh: false, salary: 5200000, working: "not_working", notice: "", join: "Immediately",
    exp: [{ period: "2019 - 2025", place: "Rumah Seduh Pelangi", position: "Head barista", jobdesk: "Bar lead, recipe calibration, stock orders" }],
    cover: "Six years of experience, the last two leading a bar team.",
  },
  {
    name: "Yoga Pradana", position: "Cashier", stage: "rejected", appliedDays: -9, phone: "0812-0000-0105", birthPlace: "Semarang", birthDate: "2003-06-09",
    domicile: "Cibubur, Jakarta Timur", height: 168, fresh: true, exp: [], salary: 4500000, working: "not_working", notice: "", join: "Immediately",
    cover: "I can work any shift.", rejectReason: "Lives too far for the closing shift",
  },
];
const STAGE_PATH = ["applied", "screening", "interview", "offer"];
for (const c of CANDIDATES) {
  const appliedAt = at(day(c.appliedDays), "10:15");
  const cand = await ins1("candidates", {
    job_position_id: pos[c.position], name: c.name, whatsapp: c.phone, email: null, birth_place: c.birthPlace, birth_date: c.birthDate,
    domicile: c.domicile, height_cm: c.height, fresh_graduate: c.fresh, work_experiences: c.exp, experience_years: c.exp.length || null,
    expected_salary: c.salary, cover_note: c.cover, employment_status: c.working, notice_period: c.notice || null, earliest_join: c.join,
    agree_terms: true, agree_interview: true, stage: c.stage, reject_reason: c.rejectReason ?? null, updated_by: c.stage === "applied" ? null : AYU,
    created_at: appliedAt,
  }, "id");
  const candEvents = [{ candidate_id: cand.id, type: "applied", to_stage: "applied", created_at: appliedAt }];
  const path = c.stage === "rejected" ? ["applied", "screening", "rejected"] : STAGE_PATH.slice(0, STAGE_PATH.indexOf(c.stage) + 1);
  for (let i = 1; i < path.length; i++) {
    const when = at(day(Math.min(-0, c.appliedDays + i * 2)), "14:00");
    candEvents.push({ candidate_id: cand.id, actor_id: AYU, type: "stage_changed", from_stage: path[i - 1], to_stage: path[i], created_at: when });
  }
  await ins("candidate_events", candEvents, "id");
  if (c.stage === "interview") {
    await ins("candidate_comments", { candidate_id: cand.id, author_id: AYU, body: "Phone screen went well. Interview at the store on Friday at 10.", created_at: at(day(c.appliedDays + 3), "11:00") }, "id");
  }
  if (c.stage === "offer") {
    await ins("candidate_comments", [
      { candidate_id: cand.id, author_id: BIMA, body: "Trial shift was great, pulled consistent shots and was friendly with guests.", created_at: at(day(c.appliedDays + 5), "16:30") },
      { candidate_id: cand.id, author_id: AYU, body: "Agreed. Offer sent, waiting for his answer.", created_at: at(day(c.appliedDays + 6), "09:20") },
    ], "id");
  }
}
console.log("Seeded recruitment.");

// ── 8. Summary ───────────────────────────────────────────────────────────────
const TABLES = [
  "roles", "role_permissions", "profiles", "business_settings",
  "categories", "units", "stations", "payment_methods", "items", "item_unit_conversions", "item_logs",
  "recipes", "recipe_items", "recipe_item_substitutes",
  "suppliers", "supplier_pics", "item_suppliers",
  "purchase_requests", "purchase_request_items", "purchases", "purchase_items", "purchase_purchase_requests",
  "stock_adjustments", "stock_counts", "stock_count_items",
  "daily_count_formulas", "daily_count_templates", "daily_count_template_items", "daily_stock_counts", "daily_stock_count_items",
  "prep_orders", "prep_order_items", "sales_entries", "sales_entry_items", "sales_entry_payments", "stock_ledger", "record_comments",
  "departments", "job_positions", "job_levels", "employment_statuses", "employees",
  "shifts", "roster_patterns", "roster_shifts", "roster_pattern_logs", "schedules", "attendance", "attendance_settings",
  "overtime_compensations", "overtime_compensation_versions", "overtime_requests",
  "payroll_settings", "payroll_settings_versions", "allowances", "payroll_component_versions", "payroll_adjustments",
  "payroll_runs", "payslips", "payslip_lines",
  "candidates", "candidate_events", "candidate_comments",
];
console.log(`\nRows in tenant ${SLUG}:`);
for (const table of TABLES) {
  const { count, error } = await db.from(table).select("*", { count: "exact", head: true }).eq("tenant_id", T);
  if (error) fail(`count ${table}`, error);
  console.log(`  ${table.padEnd(32)} ${count}`);
}
console.log(`\nLogins (password for all three: ${REMOTE ? "SEED_PASSWORD" : PASSWORD})`);
console.log("  ayu@centralperk.example        owner, Super admin");
console.log("  bima@centralperk.example       Manager");
console.log("  rina-crew@central-perk.local   crew app (Rina Kartika)");
