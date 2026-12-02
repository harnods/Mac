#!/usr/bin/env node
// Copy the HR module's data from production into the LOCAL database.
//
//   node scripts/sync-hr-from-prod.mjs --yes
//
// - Reads production read-only, over the REST API with the service key in
//   .env.local.prod-backup (gitignored). Nothing is written to production.
// - Replaces the HR tables below in the local DB (127.0.0.1:54322) in one
//   transaction. Other modules and the users (profiles / auth.users) are untouched.
// - Production user ids (employees.user_id, updated_by, …) are mapped to local
//   users by email; ones with no local user become null (crew without a login).
// - Storage files (candidate photos / CVs) are not copied.
// - The generated SQL holds crew personal data: it is written to a temp file
//   and deleted after loading.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const LOCAL_DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const PROD_ENV = path.resolve(".env.local.prod-backup");

if (!process.argv.includes("--yes")) {
  console.error("This replaces the HR tables in the LOCAL database with production data. Re-run with --yes.");
  process.exit(1);
}

const env = Object.fromEntries(
  fs.readFileSync(PROD_ENV, "utf8").split("\n").filter((l) => l.includes("=")).map((l) => {
    const i = l.indexOf("=");
    return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
  }),
);
const PROD_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!PROD_URL || !KEY) throw new Error(`${PROD_ENV} needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY`);
if (/127\.0\.0\.1|localhost/.test(PROD_URL)) throw new Error("The prod env points at a local URL — refusing.");

// Parents before children.
const TABLES = [
  "departments", "job_levels", "employment_statuses", "job_positions", "shifts",
  "allowances", "attendance_settings", "payroll_settings", "payroll_settings_versions",
  "payroll_component_versions", "overtime_compensations", "overtime_compensation_versions",
  "employees", "roster_patterns", "roster_shifts", "roster_pattern_logs", "schedules", "schedule_logs",
  "attendance", "overtime_requests", "payroll_runs", "payslips", "payslip_lines", "payroll_adjustments",
  "job_openings", "candidates", "candidate_comments", "candidate_events",
];

// Columns that reference profiles(id) and need mapping to local users.
const PROFILE_COLS = {
  allowances: ["updated_by"], attendance: ["created_by", "updated_by"], attendance_settings: ["updated_by"],
  candidate_comments: ["author_id"], candidate_events: ["actor_id"], departments: ["updated_by"],
  employees: ["updated_by", "user_id"], employment_statuses: ["updated_by"], job_levels: ["updated_by"],
  job_openings: ["created_by"], job_positions: ["updated_by"], overtime_compensation_versions: ["created_by"],
  overtime_compensations: ["updated_by"], overtime_requests: ["requested_by", "reviewed_by"],
  payroll_adjustments: ["created_by"], payroll_component_versions: ["created_by"], payroll_runs: ["created_by"],
  payroll_settings: ["updated_by"], payroll_settings_versions: ["created_by"], roster_pattern_logs: ["actor_id"],
  roster_patterns: ["created_by", "updated_by"], schedule_logs: ["actor_id"], schedules: ["updated_by"],
  shifts: ["updated_by"],
};

async function fetchAll(table, select = "*") {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${PROD_URL}/rest/v1/${table}?select=${select}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${from}-${from + 999}`, "Range-Unit": "items" },
    });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

const psql = (args, input) =>
  execFileSync("psql", ["-v", "ON_ERROR_STOP=1", "-q", "-At", LOCAL_DB, ...args], { input, encoding: "utf8" });

// Prod user id → local user id, by email.
const localUsers = JSON.parse(psql(["-c", "select coalesce(json_agg(json_build_object('id',id,'email',email)),'[]') from profiles"]));
const localByEmail = new Map(localUsers.map((u) => [u.email.toLowerCase(), u.id]));
const idMap = new Map();
const prodUsers = await fetchAll("profiles", "id,email");
for (const u of prodUsers) {
  const local = localByEmail.get((u.email ?? "").toLowerCase());
  if (local) idMap.set(u.id, local);
}

const tag = "$sync$";
let sql = "begin;\nset local session_replication_role = replica;\n";
sql += [...TABLES].reverse().map((t) => `delete from public.${t};`).join("\n") + "\n";
const summary = [];
for (const t of TABLES) {
  const rows = await fetchAll(t);
  for (const r of rows) for (const c of PROFILE_COLS[t] ?? []) if (r[c]) r[c] = idMap.get(r[c]) ?? null;
  const json = JSON.stringify(rows);
  if (json.includes(tag)) throw new Error(`Quote tag found in ${t} data`);
  sql += `insert into public.${t} select * from json_populate_recordset(null::public.${t}, ${tag}${json}${tag}::json);\n`;
  summary.push(`${t}=${rows.length}`);
}
sql += "commit;\n";

const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sync-hr-")), "hr.sql");
fs.writeFileSync(tmp, sql, { mode: 0o600 });
try {
  psql(["-f", tmp]);
} finally {
  fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
}

console.log(summary.join(" "));
console.log(`Users mapped by email: ${idMap.size}/${prodUsers.length} (unmapped crew have no login locally).`);
