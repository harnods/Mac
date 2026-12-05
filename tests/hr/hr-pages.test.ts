import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tenantAdminClient, anonKey, cleanup, isLocal, makeRole, makeUser, newCreated, seed, stamp, TEST_PASSWORD, url } from "./_db";

// Opens every HR page on the running dev server as a real signed-in user and
// checks it renders. Needs `next dev` on port 3006 (say "run local"); skipped
// when the server is not up.

const BASE = process.env.HR_TEST_BASE_URL ?? "http://localhost:3006";
const serverUp = isLocal && (await fetch(`${BASE}/login`, { signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false));

const created = newCreated();
let admin: SupabaseClient;
let adminCookie: string;
let nopermCookie: string;
let readerCookie: string;
let crewCookie: string;

/** Sign in the way the app does and return the session as a Cookie header. */
async function cookieFor(email: string): Promise<string> {
  const jar = new Map<string, string>();
  const client = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await client.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (error) throw new Error(`sign-in failed: ${error.message}`);
  return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
}

/** GET without following redirects. The dev server answers 500 for a moment
 *  while it recompiles (someone saving a file), so a 5xx is retried. */
async function get(path: string, cookie?: string): Promise<Response> {
  let res!: Response;
  for (let attempt = 0; attempt < 4; attempt++) {
    res = await fetch(`${BASE}${path}`, { headers: cookie ? { cookie } : {}, redirect: "manual", signal: AbortSignal.timeout(60_000) });
    if (res.status < 500) return res;
    await new Promise((r) => setTimeout(r, 2500));
  }
  return res;
}

/** Errors a streamed page reports inside a 200 response: a failed boundary
 *  carries its digest in the HTML. Redirects and not-found use the same
 *  channel and are not crashes. */
function streamedErrors(html: string): string[] {
  return [...html.matchAll(/data-dgst="([^"]*)"/g)].map((m) => m[1]).filter((d) => !/^NEXT_(REDIRECT|HTTP_ERROR_FALLBACK|NOT_FOUND)/.test(d));
}
const isNotFound = (res: Response, html: string) => res.status === 404 || /NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/.test(html);

/** One real id from a table, for the detail pages. */
async function anyId(table: string, filter?: (q: any) => any): Promise<string | null> { // eslint-disable-line @typescript-eslint/no-explicit-any
  let q = admin.from(table).select("id").limit(1);
  if (filter) q = filter(q);
  const { data } = await q;
  return data?.[0]?.id ?? null;
}

const LIST_PAGES = [
  "/hr/crew",
  "/hr/crew/new",
  "/hr/schedule",
  "/hr/schedule/new",
  "/hr/schedule-patterns",
  "/hr/shifts",
  "/hr/attendance",
  "/hr/attendance-settings",
  "/hr/overtime",
  "/hr/overtime-settings",
  "/hr/time-off",
  "/hr/payroll",
  "/hr/payroll-settings",
  "/hr/allowances",
  "/hr/departments",
  "/hr/job-positions",
  "/hr/job-levels",
  "/hr/employment-statuses",
  "/hr/recruitment",
  "/hr/reports/attendance",
  "/hr/reports/turnover",
  "/hr/settings",
  "/hr/settings/users",
  "/hr/settings/roles",
];

describe.skipIf(!serverUp)("HR pages", () => {
  const detailPages: string[] = [];
  let draftPdf: string | null = null;

  beforeAll(async () => {
    admin = await tenantAdminClient();
    const nopermRole = await makeRole(admin, created, "pages-noperm", []);
    const readerRole = await makeRole(admin, created, "pages-reader", ["employees:read"]);
    const [a, n, r] = await Promise.all([makeUser(admin, created, "admin"), makeUser(admin, created, nopermRole), makeUser(admin, created, readerRole)]);
    [adminCookie, nopermCookie, readerCookie] = await Promise.all([cookieFor(a.email), cookieFor(n.email), cookieFor(r.email)]);
    // A crew login: the "crew" role, linked to a crew record.
    const c = await makeUser(admin, created, "crew");
    await seed(admin, created, "employees", { name: `HR pages crew ${stamp}`, user_id: c.id, join_date: "2026-01-01" });
    crewCookie = await cookieFor(c.email);

    // Real records only: the other HR test files create and delete "HR …" rows
    // while this one runs.
    const crew = await anyId("employees", (q) => q.is("deleted_at", null).not("name", "like", "HR %"));
    const component = await anyId("allowances", (q) => q.not("name", "like", "HR %"));
    const overtime = await anyId("overtime_compensations");
    const pattern = await anyId("roster_patterns");
    // Not the throwaway roles the DB tests create and delete ("hrtest-…", "rls-…").
    const roles = (await admin.from("roles").select("id").not("name", "like", "hrtest-%").not("name", "like", "rls-%")).data ?? [];
    const position = await anyId("job_positions");
    const candidate = (await admin.from("candidates").select("id,job_position_id").not("job_position_id", "is", null).not("name", "like", "HR %").limit(1)).data?.[0];
    const slips = async (status: string) =>
      (await admin.from("payslips").select("id,employee_id,payroll_runs!inner(status)").eq("payroll_runs.status", status).gte("payroll_runs.anchor_year", 2000).limit(1)).data?.[0];
    const payslip = await slips("finalized");
    const draft = await slips("draft");
    if (draft) draftPdf = `/hr/crew/${draft.employee_id}/payslips/${draft.id}/pdf`;
    if (crew) detailPages.push(`/hr/crew/${crew}`, `/hr/crew/${crew}/edit`);
    if (component) detailPages.push(`/hr/allowances/${component}`);
    if (overtime) detailPages.push(`/hr/overtime-settings/${overtime}`);
    if (pattern) detailPages.push(`/hr/schedule-patterns/${pattern}`);
    for (const role of roles) detailPages.push(`/hr/settings/roles/${role.id}`);
    if (position) detailPages.push(`/hr/recruitment/${position}`);
    if (candidate) detailPages.push(`/hr/recruitment/${candidate.job_position_id}/c/${candidate.id}`);
    if (payslip) detailPages.push(`/hr/crew/${payslip.employee_id}/payslips/${payslip.id}/pdf`);
  }, 120_000);

  afterAll(async () => {
    if (admin) await cleanup(admin, created);
  });

  /** A page that rendered: 200, HTML, and none of Next's error screens. */
  async function expectRenders(path: string, cookie: string) {
    const res = await get(path, cookie);
    expect(res.status, `${path} → ${res.status} ${res.headers.get("location") ?? ""}`).toBe(200);
    if (res.headers.get("content-type")?.includes("application/pdf")) {
      expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(500);
      return;
    }
    const html = await res.text();
    expect(html, path).not.toMatch(/Application error|Unhandled Runtime Error|id="__next_error__"/);
    expect(streamedErrors(html), path).toEqual([]);
    expect(isNotFound(res, html), `${path} is a not-found page`).toBe(false);
    expect(html.length, path).toBeGreaterThan(2000);
  }

  describe("an admin can open", () => {
    for (const path of LIST_PAGES) {
      it(path, () => expectRenders(path, adminCookie), 90_000);
    }
    it("every detail page that has data", async () => {
      expect(detailPages.length).toBeGreaterThan(0);
      for (const path of detailPages) await expectRenders(path, adminCookie);
    }, 300_000);
  });

  describe("an admin gets a not-found page, not a crash, for", () => {
    const ghost = "00000000-0000-4000-8000-000000000000";
    for (const path of [`/hr/crew/${ghost}`, `/hr/crew/${ghost}/edit`, "/hr/crew/not-a-uuid", `/hr/allowances/${ghost}`, `/hr/overtime-settings/${ghost}`, `/hr/schedule-patterns/${ghost}`, `/hr/recruitment/${ghost}`, `/hr/recruitment/${ghost}/c/${ghost}`, `/hr/settings/roles/${ghost}`, "/hr/does-not-exist"]) {
      it(path, async () => {
        const res = await get(path, adminCookie);
        const html = res.status === 307 ? "" : await res.text();
        expect(res.status, path).toBeLessThan(500);
        expect(streamedErrors(html), path).toEqual([]);
        expect(res.status === 307 || isNotFound(res, html), `${path} → ${res.status}, rendered as a normal page`).toBe(true);
      }, 90_000);
    }
  });

  describe("odd query strings do not crash", () => {
    for (const path of [
      "/hr/crew?page=9999",
      "/hr/crew?page=-1",
      "/hr/crew?page=abc",
      "/hr/crew?q=%27%3B%20drop%20table%20employees%3B--",
      "/hr/crew?q=%25%5C_%F0%9F%98%80",
      "/hr/attendance?date=2026-02-30",
      "/hr/attendance?date=not-a-date",
      "/hr/attendance?from=2026-12-31&to=2026-01-01",
      "/hr/payroll?year=1800&month=13",
      "/hr/payroll?year=abc&month=-1",
      "/hr/schedule?week=not-a-date",
      "/hr/schedule?start=2026-02-30",
      "/hr/reports/turnover?year=3000",
      "/hr/reports/turnover?year=abc",
      "/hr/reports/attendance?month=13&year=2026",
      "/hr/overtime?status=nonsense",
    ]) {
      it(path, () => expectRenders(path, adminCookie), 90_000);
    }
  });

  describe("access", () => {
    it("sends a signed-out visitor to the login page", async () => {
      for (const path of ["/hr/crew", "/hr/payroll", "/hr/settings/users"]) {
        const res = await get(path);
        expect(res.status, path).toBe(307);
        expect(res.headers.get("location"), path).toContain("/login");
      }
    }, 90_000);

    it("keeps a signed-in user with no HR permission out of every HR page", async () => {
      for (const path of ["/hr/crew", "/hr/payroll", "/hr/attendance", "/hr/recruitment", "/hr/settings/users", "/hr/settings/roles"]) {
        const res = await get(path, nopermCookie);
        const html = res.status === 200 ? await res.text() : "";
        const keptOut = res.status === 307 ? !/\/hr\//.test(res.headers.get("location") ?? "") : /NEXT_REDIRECT;(replace|push);\/(inventory|me|login)|no access|No access/i.test(html);
        expect(keptOut, `${path} → ${res.status} ${res.headers.get("location") ?? ""}`).toBe(true);
      }
    }, 180_000);

    it("does not serve a payslip PDF to a signed-out visitor or a user with no HR permission", async () => {
      const pdf = detailPages.find((p) => p.endsWith("/pdf"));
      if (!pdf) return;
      for (const cookie of [undefined, nopermCookie]) {
        const res = await get(pdf, cookie);
        expect(res.headers.get("content-type") ?? "", `${pdf} as ${cookie ? "no-permission user" : "visitor"} → ${res.status}`).not.toContain("application/pdf");
      }
    }, 90_000);

    it("serves a payslip PDF only for a confirmed run, and only with the compensation permission", async () => {
      const pdf = detailPages.find((p) => p.endsWith("/pdf"));
      if (pdf) expect((await get(pdf, readerCookie)).status, "read-only HR user").toBe(403);
      if (draftPdf) expect((await get(draftPdf, adminCookie)).status, "draft run").toBe(404);
      if (pdf) expect((await get(pdf.replace(/crew\/[^/]+/, "crew/00000000-0000-4000-8000-000000000000"), adminCookie)).status, "another crew's id").toBe(404);
    }, 90_000);

    it("a crew still opens the crew app (their own record, attendance and payslips), and no HR page", async () => {
      for (const path of ["/me", "/me/attendance", "/me/schedule", "/me/payslip", "/me/profile", "/me/overtime"]) await expectRenders(path, crewCookie);
      const res = await get("/hr/crew", crewCookie);
      expect(res.status === 307 && !/\/hr\//.test(res.headers.get("location") ?? ""), `/hr/crew → ${res.status}`).toBe(true);
    }, 180_000);

    it("lets a read-only HR user open the lists", async () => {
      for (const path of ["/hr/crew", "/hr/attendance", "/hr/schedule"]) await expectRenders(path, readerCookie);
    }, 180_000);
  });
});
