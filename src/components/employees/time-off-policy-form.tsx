"use client";

import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  AssignDrawer,
  Banner,
  Button,
  Checkbox,
  DatePicker,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Input,
  Radio,
  Select,
  Text,
  Toggle,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { createTimeOffPolicy, updateTimeOffPolicy } from "@/app/actions/time-off";
import { CrewAvatarName } from "@/components/shared/crew-name";
import { todayJakarta } from "@/lib/time-off";
import type { TimeOffPolicy } from "@/lib/supabase/types";

const LIST = "/hr/time-off-policies";
const NAME_MAX = 60;
const CODE_MAX = 5;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November"];
// "12" is the end of the year: the carried days never lapse early.
const NO_EXPIRY = "12";
const EXPIRY_OPTIONS = [
  ...MONTHS.map((m, i) => ({ value: String(i + 1), label: `End of ${m}` })),
  { value: NO_EXPIRY, label: "End of the year" },
];

const digits = (v: string) => cleanDecimal(v, true);

/** A setting's own field, lined up with the toggle label (30px switch + its gap) and half the form wide. */
function Under({ children }: { children: ReactNode }) {
  return (
    <div style={{ paddingLeft: "calc(30px + var(--mp-spacing-3))" }}>
      <FormRow>{children}</FormRow>
    </div>
  );
}

/** A toggle with the field it switches on underneath. */
function Rule({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>{children}</div>;
}

type Errors = { name?: string; code?: string; effective?: string; days?: string; carry?: string; maxDays?: string; notice?: string };

/** A crew the policy can be assigned to. */
export type PolicyCrew = {
  id: string;
  name: string;
  jobPosition: string | null;
  jobLevel: string | null;
  department: string | null;
  photoUrl: string | null;
};

const secondary = { color: "var(--mp-colors-text-secondary)" };

/** New (no `policy`) or edit a time off policy: its information, balance, request rules and who can take it. */
export function TimeOffPolicyForm({ policy, crew }: { policy?: TimeOffPolicy; crew: PolicyCrew[] }) {
  const router = useRouter();
  const isEdit = !!policy;
  const [pending, start] = useTransition();

  // Policy information
  const [name, setName] = useState(policy?.name ?? "");
  const [code, setCode] = useState(policy?.code ?? "");
  const [effectiveDate, setEffectiveDate] = useState(policy?.effective_date ?? todayJakarta());

  // Balance
  const [limited, setLimited] = useState(policy ? policy.allowance_type === "yearly" : true);
  const [days, setDays] = useState(policy?.days != null ? String(policy.days) : "");
  const [serviceMonths, setServiceMonths] = useState(String(policy?.min_service_months ?? 0));
  const [prorate, setProrate] = useState(policy?.prorate_first_year ?? false);
  const [carryOn, setCarryOn] = useState((policy?.carry_over_days ?? 0) > 0);
  const [carryDays, setCarryDays] = useState(policy?.carry_over_days ? String(policy.carry_over_days) : "");
  const [carryExpiry, setCarryExpiry] = useState(policy?.carry_over_expiry_months ? String(policy.carry_over_expiry_months) : NO_EXPIRY);

  // Request rules
  const [paid, setPaid] = useState(policy?.is_paid ?? true);
  const [crewApp, setCrewApp] = useState(policy?.show_in_crew_app ?? true);
  const [maxOn, setMaxOn] = useState(policy?.max_days_per_request != null);
  const [maxDays, setMaxDays] = useState(policy?.max_days_per_request != null ? String(policy.max_days_per_request) : "");
  const [noticeOn, setNoticeOn] = useState((policy?.min_notice_days ?? 0) > 0);
  const [noticeDays, setNoticeDays] = useState(policy?.min_notice_days ? String(policy.min_notice_days) : "");
  const [countDaysOff, setCountDaysOff] = useState(policy?.count_days_off ?? false);
  const [halfDay, setHalfDay] = useState(policy?.allow_half_day ?? false);

  // Assign crew
  const [defaultNew, setDefaultNew] = useState(policy?.default_for_new_crew ?? false);
  const [assigned, setAssigned] = useState<string[]>(policy?.employee_ids ?? []);
  const [assignOpen, setAssignOpen] = useState(false);
  const assignItems = useMemo(
    () => crew.map((c) => ({ id: c.id, name: c.name, description: [c.jobPosition, c.department].filter(Boolean).join(" · ") || null, photoUrl: c.photoUrl })),
    [crew],
  );
  const crewById = useMemo(() => new Map(crew.map((c) => [c.id, c])), [crew]);
  const assignedCrew = assigned.map((id) => crewById.get(id)).filter((c): c is PolicyCrew => !!c);

  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const clear = (key: keyof Errors) => setErrors((p) => ({ ...p, [key]: undefined }));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = "You must fill in policy name";
    if (!code.trim()) next.code = "You must fill in policy code";
    else if (!/^[A-Za-z0-9]{2,5}$/.test(code.trim())) next.code = "Use 2 to 5 letters or numbers";
    if (!effectiveDate) next.effective = "You must fill in effective date";
    if (limited && !(Number(days) > 0)) next.days = "You must fill in days per year";
    if (limited && carryOn && !(Number(carryDays) > 0)) next.carry = "You must fill in maximum days to carry over";
    if (maxOn && !(Number(maxDays) > 0)) next.maxDays = "You must fill in maximum days per request";
    if (noticeOn && !(Number(noticeDays) > 0)) next.notice = "You must fill in notice";
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    start(async () => {
      const input = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        effective_date: effectiveDate,
        is_paid: paid,
        allowance_type: limited ? "yearly" : "unlimited",
        days: limited ? Number(days) : null,
        min_service_months: Number(serviceMonths) || 0,
        prorate_first_year: limited && prorate,
        carry_over_days: limited && carryOn ? Number(carryDays) : 0,
        carry_over_expiry_months: limited && carryOn && carryExpiry !== NO_EXPIRY ? Number(carryExpiry) : null,
        show_in_crew_app: crewApp,
        max_days_per_request: maxOn ? Number(maxDays) : null,
        min_notice_days: noticeOn ? Number(noticeDays) : 0,
        count_days_off: countDaysOff,
        allow_half_day: halfDay,
        default_for_new_crew: defaultNew,
        employee_ids: assignedCrew.map((c) => c.id),
      };
      const res = policy ? await updateTimeOffPolicy(policy.id, input) : await createTimeOffPolicy(input);
      if (!res.ok) {
        setServerError(res.error);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      toast.success(isEdit ? "Policy updated" : "Policy created");
      router.push(policy ? `${LIST}/${policy.id}` : res.id ? `${LIST}/${res.id}` : LIST);
      router.refresh();
    });
  }

  return (
    <FormLayout onSubmit={handleSubmit}>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Policy information">
        <FormRow>
          <FormControl
            label="Policy name"
            htmlFor="top-name"
            isRequired
            isInvalid={!!errors.name}
            errorMessage={errors.name}
            helpText={policy?.is_default ? "A default policy keeps its name." : undefined}
            maxLength={NAME_MAX}
            valueLength={name.length}
          >
            <Input
              id="top-name"
              value={name}
              isFullWidth
              autoFocus={!isEdit}
              disabled={policy?.is_default}
              maxLength={NAME_MAX}
              isInvalid={!!errors.name}
              onChange={(e) => {
                setName(e.target.value);
                clear("name");
              }}
            />
          </FormControl>
          <FormControl
            label="Policy code"
            htmlFor="top-code"
            isRequired
            isInvalid={!!errors.code}
            errorMessage={errors.code}
            helpText="A short label, such as ANL for annual leave."
            maxLength={CODE_MAX}
            valueLength={code.length}
          >
            <Input
              id="top-code"
              value={code}
              isFullWidth
              maxLength={CODE_MAX}
              isInvalid={!!errors.code}
              onChange={(e) => {
                setCode(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase());
                clear("code");
              }}
            />
          </FormControl>
        </FormRow>
        <FormRow>
          <FormControl
            label="Effective date"
            htmlFor="top-effective"
            isRequired
            isInvalid={!!errors.effective}
            errorMessage={errors.effective}
            helpText={
              isEdit
                ? "Keep the date to correct these rules. Pick a new date to change the rules from that day; the earlier rules stay in the changelog."
                : "The policy can be used for time off from this date."
            }
          >
            <DatePicker
              id="top-effective"
              value={effectiveDate}
              isInvalid={!!errors.effective}
              onChange={(v) => {
                setEffectiveDate(v);
                clear("effective");
              }}
            />
          </FormControl>
        </FormRow>
      </FormSection>

      <FormSection title="Balance">
        <FormControl label="Balance limit" isRequired>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            <Radio
              name="top-limit"
              checked={limited}
              onChange={() => setLimited(true)}
              label="Limited"
              description="Crew get a number of days every calendar year, tracked as a balance."
            />
            <Radio
              name="top-limit"
              checked={!limited}
              onChange={() => setLimited(false)}
              label="Unlimited"
              description="No balance to track. Each request still needs approval."
            />
          </div>
        </FormControl>

        {limited && (
          <FormRow>
            <FormControl
              label="Days per year"
              htmlFor="top-days"
              isRequired
              isInvalid={!!errors.days}
              errorMessage={errors.days}
              helpText="Crew get this balance every 1 January."
            >
              <Input
                id="top-days"
                inputMode="numeric"
                suffix="days"
                hasAddonBackground
                value={days}
                isFullWidth
                isInvalid={!!errors.days}
                onChange={(e) => {
                  setDays(digits(e.target.value));
                  clear("days");
                }}
              />
            </FormControl>
          </FormRow>
        )}

        <FormRow>
          <FormControl
            label="Waiting period"
            htmlFor="top-service"
            helpText={
              Number(serviceMonths) > 0
                ? `Crew can take it after working ${Number(serviceMonths)} ${Number(serviceMonths) === 1 ? "month" : "months"}.`
                : "Crew can take it from their first day."
            }
          >
            <Input
              id="top-service"
              inputMode="numeric"
              suffix="months"
              hasAddonBackground
              value={serviceMonths}
              isFullWidth
              onChange={(e) => setServiceMonths(digits(e.target.value))}
            />
          </FormControl>
        </FormRow>

        {limited && (
          <>
            <Toggle
              id="top-prorate"
              checked={prorate}
              onChange={(e) => setProrate(e.target.checked)}
              label="Prorate the first year"
              description="In their first year, crew get only the share for the months left, counted from the end of the waiting period (or their join date) and rounded up."
            />
            <Rule>
              <Toggle
                id="top-carry"
                checked={carryOn}
                onChange={(e) => {
                  setCarryOn(e.target.checked);
                  clear("carry");
                }}
                label="Carry over unused days"
                description="Days left at the end of the year move into the next year."
              />
              {carryOn && (
                <Under>
                  <FormControl
                    label="Maximum days"
                    htmlFor="top-carry-days"
                    isRequired
                    isInvalid={!!errors.carry}
                    errorMessage={errors.carry}
                  >
                    <Input
                      id="top-carry-days"
                      inputMode="numeric"
                      suffix="days"
                      hasAddonBackground
                      value={carryDays}
                      isFullWidth
                      isInvalid={!!errors.carry}
                      onChange={(e) => {
                        setCarryDays(digits(e.target.value));
                        clear("carry");
                      }}
                    />
                  </FormControl>
                  <FormControl label="Carried days expire at" htmlFor="top-carry-expiry">
                    <Select
                      id="top-carry-expiry"
                      value={carryExpiry}
                      isFullWidth
                      onChange={(e) => setCarryExpiry(e.target.value)}
                      options={EXPIRY_OPTIONS}
                    />
                  </FormControl>
                </Under>
              )}
            </Rule>
          </>
        )}
      </FormSection>

      <FormSection title="Request rules">
        <Toggle
          id="top-paid"
          checked={paid}
          onChange={(e) => setPaid(e.target.checked)}
          label="Paid leave"
          description={paid ? "Days on this leave are paid as usual." : "Each day on this leave is deducted like an absence."}
        />
        <Toggle
          id="top-crew-app"
          checked={crewApp}
          onChange={(e) => setCrewApp(e.target.checked)}
          label="Show in the crew app"
          description={crewApp ? "Crew can request this time off themselves." : "Only the back office can record this time off."}
        />
        <Toggle
          id="top-half-day"
          checked={halfDay}
          onChange={(e) => setHalfDay(e.target.checked)}
          label="Half-day request"
          description={halfDay ? "Crew can request a full day or half a day. A half day uses 0,5 day." : "Crew can only request full days."}
        />
        <Rule>
          <Toggle
            id="top-max"
            checked={maxOn}
            onChange={(e) => {
              setMaxOn(e.target.checked);
              clear("maxDays");
            }}
            label="Maximum days per request"
            description="Limits how many days one request can take, such as 3 days for a wedding."
          />
          {maxOn && (
            <Under>
              <FormControl
                label="Maximum days"
                htmlFor="top-max-days"
                isRequired
                isInvalid={!!errors.maxDays}
                errorMessage={errors.maxDays}
              >
                <Input
                  id="top-max-days"
                  inputMode="numeric"
                  suffix="days"
                  hasAddonBackground
                  value={maxDays}
                  isFullWidth
                  isInvalid={!!errors.maxDays}
                  onChange={(e) => {
                    setMaxDays(digits(e.target.value));
                    clear("maxDays");
                  }}
                />
              </FormControl>
            </Under>
          )}
        </Rule>
        <Rule>
          <Toggle
            id="top-notice"
            checked={noticeOn}
            onChange={(e) => {
              setNoticeOn(e.target.checked);
              clear("notice");
            }}
            label="Notice"
            description="Crew must ask ahead, so the roster can be covered. It does not apply to time off the back office records."
          />
          {noticeOn && (
            <Under>
              <FormControl label="Ask at least" htmlFor="top-notice-days" isRequired isInvalid={!!errors.notice} errorMessage={errors.notice}>
                <Input
                  id="top-notice-days"
                  inputMode="numeric"
                  suffix="days ahead"
                  hasAddonBackground
                  value={noticeDays}
                  isFullWidth
                  isInvalid={!!errors.notice}
                  onChange={(e) => {
                    setNoticeDays(digits(e.target.value));
                    clear("notice");
                  }}
                />
              </FormControl>
            </Under>
          )}
        </Rule>
        <Toggle
          id="top-days-off"
          checked={countDaysOff}
          onChange={(e) => setCountDaysOff(e.target.checked)}
          label="Count rostered days off"
          description={
            countDaysOff
              ? "Every date in the request is counted, days off included."
              : "Days the crew is rostered on Day off are not counted."
          }
        />
      </FormSection>

      <FormSection title="Assign crew">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          <Text as="p" size="body" style={secondary}>
            Only the crew assigned to this policy can take it.
          </Text>
          <div>
            <Button type="button" variant="secondary" onClick={() => setAssignOpen(true)}>
              {assignedCrew.length ? "Assign and update crew" : "Assign crew"}
            </Button>
          </div>
          {assignedCrew.length > 0 && (
            <div>
              <Text as="p" size="body" weight="semiBold">
                {assignedCrew.length} crew assigned
              </Text>
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {assignedCrew.map((c) => (
                  <li key={c.id} style={{ padding: "var(--mp-spacing-1-5) 0" }}>
                    <CrewAvatarName id={c.id} name={c.name} photoUrl={c.photoUrl} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <Checkbox
          id="top-default-new"
          checked={defaultNew}
          onChange={(e) => setDefaultNew(e.target.checked)}
          label="Make this the default time off policy for new crew"
          description="Crew who join later are assigned to this policy automatically."
        />
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" href={policy ? `${LIST}/${policy.id}` : LIST}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          {isEdit ? "Save changes" : "Create policy"}
        </Button>
      </FormActions>
      <AssignDrawer
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign crew"
        question={`Which crew can take ${name.trim() || "this time off"}${code.trim() ? ` (${code.trim()})` : ""}?`}
        items={assignItems}
        value={assigned}
        onConfirm={setAssigned}
        availableTitle="Crew"
        assignedTitle="Assigned crew"
        searchLabel="Search crew"
      />
    </FormLayout>
  );
}
