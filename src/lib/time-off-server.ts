import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { chargedDays, requestError, todayJakarta, versionOn, type PolicyRules, type RequestFacts } from "@/lib/time-off";
import { crewHasLeft, type CrewTenure } from "@/lib/crew-access";
import type { TimeOffPolicy, TimeOffPolicyVersion } from "@/lib/supabase/types";

const VERSION_COLUMNS =
  "id,effective_date,is_paid,allowance_type,days,min_service_months,prorate_first_year,carry_over_days,carry_over_expiry_months,show_in_crew_app,max_days_per_request,min_notice_days,count_days_off,allow_half_day";

export const POLICY_COLUMNS = `id,name,code,default_for_new_crew,is_default,active,updated_by,updated_at, assignments:time_off_policy_assignments(employee_id), versions:time_off_policy_versions(${VERSION_COLUMNS})`;

/**
 * A policy row with the rules of the version in effect on `onDate` laid flat
 * on it. Postgres numerics arrive as strings.
 */
export function toPolicy(row: Record<string, unknown>, onDate: string = todayJakarta()): TimeOffPolicy {
  const { assignments, versions: rawVersions, ...rest } = row as {
    assignments?: { employee_id: string }[];
    versions?: (Omit<TimeOffPolicyVersion, "days"> & { days: number | string | null })[];
  };
  const versions: TimeOffPolicyVersion[] = (rawVersions ?? [])
    .map((v) => ({ ...v, days: v.days == null ? null : Number(v.days) }))
    .sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  const current = versionOn(versions, onDate);
  if (!current) throw new Error(`Time off policy ${String(row.id)} has no version`);
  const { id: _versionId, ...rules } = current;
  void _versionId;
  return {
    ...(rest as Pick<TimeOffPolicy, "id" | "name" | "code" | "default_for_new_crew" | "is_default" | "active" | "updated_by" | "updated_at">),
    ...rules,
    versions,
    first_effective_date: versions[0].effective_date,
    employee_ids: (assignments ?? []).map((a) => a.employee_id),
  };
}

/**
 * Works out the days a request charges and checks it against its policy, the
 * crew's balance and their other requests. Shared by the back office (the
 * signed-in client) and the crew app (the tenant's service client).
 */
export async function checkTimeOffRequest(
  db: SupabaseClient,
  args: {
    employeeId: string;
    policyId: string;
    start: string;
    end: string;
    /** Half of one day. */
    halfDay?: boolean;
    /** The request being edited, left out of the balance and overlap checks. */
    excludeId?: string;
    /** A crew asking for themselves: the notice applies, and the policy must be active and open to crew. */
    selfService: boolean;
  },
): Promise<{ ok: true; days: number } | { ok: false; error: string }> {
  const { employeeId, policyId, start, end, excludeId, selfService } = args;
  const halfDay = !!args.halfDay;

  const [{ data: policyRow }, { data: crew }, { data: others }, { data: offDays }, { data: adjustments }] = await Promise.all([
    db.from("time_off_policies").select(POLICY_COLUMNS).eq("id", policyId).maybeSingle(),
    db.from("employees").select("id,join_date,active,inactive_date,termination_date,last_day").eq("id", employeeId).is("deleted_at", null).maybeSingle(),
    db.from("time_off_requests").select("id,policy_id,start_date,end_date,days,status").eq("employee_id", employeeId),
    db
      .from("schedules")
      .select("work_date, shifts!inner(name)")
      .eq("employee_id", employeeId)
      .eq("shifts.name", "Day off")
      .gte("work_date", start)
      .lte("work_date", end),
    db.from("time_off_adjustments").select("adjustment_date,days").eq("employee_id", employeeId).eq("policy_id", policyId),
  ]);

  if (!policyRow) return { ok: false, error: "Time off policy not found" };
  if (!crew) return { ok: false, error: "Crew not found" };
  // No time off for someone who is not working then: resigned or inactive by
  // the end of the leave, or not joined yet when it starts.
  if (crewHasLeft(crew as CrewTenure, end)) return { ok: false, error: "This crew is no longer working on these dates" };
  if (crew.join_date && start < (crew.join_date as string).slice(0, 10)) {
    return { ok: false, error: "Time off can't start before the crew's join date" };
  }

  // The rules in effect on the day the leave starts.
  const policy = toPolicy(policyRow as Record<string, unknown>, start);
  if (selfService && !(policy.active && policy.show_in_crew_app)) return { ok: false, error: `${policy.name} is not available` };

  const rosteredOff = policy.count_days_off ? [] : ((offDays ?? []) as { work_date: string }[]).map((d) => d.work_date);
  const days = chargedDays(start, end, rosteredOff, halfDay);
  const error = requestError({
    policy: policy as PolicyRules & { id: string },
    crew: { id: crew.id as string, join_date: crew.join_date as string | null },
    start,
    end,
    days,
    halfDay,
    others: ((others ?? []) as (RequestFacts & { id: string; policy_id: string })[])
      .filter((o) => o.id !== excludeId)
      .map((o) => ({ ...o, days: Number(o.days) || 0 })),
    adjustments: ((adjustments ?? []) as { adjustment_date: string; days: number | string }[]).map((a) => ({
      adjustment_date: a.adjustment_date,
      days: Number(a.days) || 0,
    })),
    enforceNotice: selfService,
    today: todayJakarta(),
  });
  return error ? { ok: false, error } : { ok: true, days };
}
