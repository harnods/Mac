// Audit every table in the back office for column balance, on the local stack.
//
//   node scripts/seed-demo-tenant.mjs   # once: the Central Perk demo tenant
//   node scripts/table-audit.mjs        # crawl, measure, screenshot
//
// Signs in as the demo owner, follows the app's links (one page per route
// pattern), opens every tab, and for each table records its width, how much
// of it the data columns use, and a screenshot. Output: .table-audit/
// (report.json, report.md and one PNG per table). Local only.
import { chromium } from "playwright";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const BASE = process.env.AUDIT_BASE ?? "http://localhost:3006";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("Local stack only");
const OUT = ".table-audit";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${BASE}/login`);
await page.locator("input[type=email]").fill(process.env.AUDIT_EMAIL ?? "ayu@centralperk.example");
await page.locator("input[type=password]").fill(process.env.AUDIT_PASSWORD ?? "demo-Perk-2026");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });

// A route pattern: ids and numbers become ":id", so each kind of page is visited once.
const pattern = (p) => p.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, "/:id").replace(/\/\d+(?=\/|$)/g, "/:n");
const SKIP = /^\/(login|signup|logout|help-center|me|order|takeaway|apply|landing|menu-book|platform)\b|\/print|\/export|\.(pdf|csv|xlsx)$/;
const seen = new Set();
// Start from every list page (sidebar groups fold, so links alone miss some);
// detail pages are reached from their lists.
const queue = `/inventory/products /inventory/ingredients /inventory/supplies /inventory/prep-items /inventory
  /recipes /prep-orders /purchasing/purchases /purchasing/requests /purchasing/suppliers /sales /reports
  /reports/sales /reports/service-charge /stock/adjustments /stock/counts /stock/daily-counts /categories
  /settings/general /settings/locations /settings/loyalty /settings/payment-methods /settings/roles
  /settings/stations /settings/tables /settings/units /settings/users /settings/daily-stock-count
  /hr/crew /hr/attendance /hr/schedule /hr/schedule-patterns /hr/overtime /hr/payroll /hr/recruitment
  /hr/time-off /hr/reports/attendance /hr/reports/turnover /hr/settings/users /hr/settings/roles
  /hr/job-positions /hr/job-levels /hr/departments /hr/employment-statuses /hr/shifts /hr/allowances
  /hr/overtime-settings /hr/payroll-settings /hr/attendance-settings`.split(/\s+/).filter(Boolean);
const results = [];
let shot = 0;

async function measure(label) {
  const tables = await page.$$eval("table.pxl-datatable", (els) =>
    els.filter((t) => t.offsetParent !== null).map((t) => {
      const frame = t.closest(".pxl-datatable-frame") ?? t;
      const head = t.querySelector("thead tr") ?? t.querySelector("tr");
      const cells = head ? [...head.children] : [];
      const packed = !!t.querySelector("tr[data-packed]");
      const cols = cells.map((c) => ({
        text: (c.textContent ?? "").trim().slice(0, 30),
        w: Math.round(c.getBoundingClientRect().width),
        spacer: c.getAttribute("aria-hidden") === "true",
      }));
      const data = cols.filter((c) => !c.spacer);
      const used = data.reduce((s, c) => s + c.w, 0);
      // Columns whose cells read "<number> <unit>" (owner: qty and unit in separate columns).
      const rowsEls = [...t.querySelectorAll("tbody tr")].slice(0, 6);
      const qtyUnit = cols.map((c, i) => {
        const texts = rowsEls.map((r) => (r.children[i]?.textContent ?? "").trim()).filter(Boolean);
        return texts.length > 0 && texts.filter((x) => /^[-+−]?[\d.,]+\s?[a-zA-Z]{1,8}$/.test(x)).length >= Math.ceil(texts.length / 2);
      });
      const mixed = cols.filter((c, i) => qtyUnit[i]).map((c) => c.text);
      return { packed, frameW: Math.round(frame.getBoundingClientRect().width), used, cols, mixed, rows: t.querySelectorAll("tbody tr").length };
    }),
  );
  const handles = (await page.$$("table.pxl-datatable")).filter(Boolean);
  const visible = [];
  for (const h of handles) if (await h.isVisible()) visible.push(h);
  for (let i = 0; i < tables.length; i++) {
    const t = tables[i];
    const file = `${String(++shot).padStart(3, "0")}.png`;
    const frame = await visible[i]?.evaluateHandle((el) => el.closest(".pxl-datatable-frame") ?? el);
    try { await frame?.asElement()?.screenshot({ path: `${OUT}/${file}` }); } catch {}
    const ratio = t.frameW ? t.used / t.frameW : 1;
    const widest = Math.max(...t.cols.filter((c) => !c.spacer).map((c) => c.w), 0);
    const flags = [];
    // Packed tables should use about 100% minus the spacer share (Table.tsx spacerShare).
    const dataCols = t.cols.filter((c) => !c.spacer && c.text).length;
    const expect = 100 - Math.max(25, 60 - 10 * Math.max(dataCols, 1));
    if (t.packed && ratio * 100 < expect - 12 && t.frameW > 700) flags.push(`packed uses ${Math.round(ratio * 100)}%, expected about ${expect}%`);
    if (!t.packed && t.cols.length <= 5 && widest > t.frameW * 0.55) flags.push(`one column takes ${Math.round((widest / t.frameW) * 100)}%`);
    if (t.mixed.length) flags.push(`qty+unit in one column: ${t.mixed.join(", ")}`);
    results.push({ page: label, file, ...t, ratio: Math.round(ratio * 100), flags });
  }
}

async function visit(path) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle", timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(400);
  await measure(path);
  // Every tab on the page.
  const tabs = await page.getByRole("tab").all();
  for (let i = 0; i < tabs.length; i++) {
    const tab = (await page.getByRole("tab").all())[i];
    if (!tab || (await tab.getAttribute("aria-selected")) === "true") continue;
    const name = ((await tab.textContent()) ?? "").trim();
    await tab.click().catch(() => {});
    await page.waitForTimeout(600);
    await measure(`${path} › ${name}`);
  }
  // Links to explore: nav and the first link of each kind on this page.
  const hrefs = await page.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href")));
  for (const h of hrefs) {
    const p = (h ?? "").split(/[?#]/)[0];
    if (!p || SKIP.test(p)) continue;
    const key = pattern(p);
    if (seen.has(key)) continue;
    seen.add(key);
    queue.push(p);
  }
}

for (const q of queue) seen.add(pattern(q));
while (queue.length && seen.size < 400) {
  const p = queue.shift();
  console.log("visit", p);
  await visit(p);
}
await browser.close();

writeFileSync(`${OUT}/report.json`, JSON.stringify(results, null, 1));
const md = ["| # | Page | Packed | Width | Used | Columns | Flags |", "|---|---|---|---|---|---|---|"];
for (const r of results) {
  md.push(`| ${r.file} | ${r.page} | ${r.packed ? "yes" : ""} | ${r.frameW} | ${r.ratio}% | ${r.cols.filter((c) => !c.spacer).map((c) => `${c.text || "·"} ${c.w}`).join(", ")} | ${r.flags.join("; ")} |`);
}
writeFileSync(`${OUT}/report.md`, md.join("\n") + "\n");
console.log(`\n${results.length} tables on ${seen.size} routes; flagged: ${results.filter((r) => r.flags.length).length}`);
