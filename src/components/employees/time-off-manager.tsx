"use client";

import { useMemo, useState, useTransition, type FormEvent, type MouseEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Autocomplete,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DatePicker,
  DeleteConfirmModal,
  EmptyState,
  FilterBar,
  FormControl,
  FormRow,
  InfoList,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  PageTabs,
  RowActions,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  Text,
  TextLink,
  Textarea,
  UrlFilterSelect,
  UrlSearchInput,
  badgeColor,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import {
  createTimeOffAdjustment,
  createTimeOffRequest,
  updateTimeOffRequest,
  setTimeOffRequestStatus,
  deleteTimeOffRequest,
} from "@/app/actions/time-off";
import { formatDate } from "@/lib/format";
import { TIME_OFF_STATUS_LABEL, allowanceLabel, balanceFor, dayCount, eligibleFrom, formatDays, policyApplies, rangesOverlap } from "@/lib/time-off";
import type { TimeOffAdjustment, TimeOffPolicy, TimeOffRequestWithRelations } from "@/lib/supabase/types";
import { CrewAvatarName } from "@/components/shared/crew-name";

type Status = "pending" | "approved" | "rejected";
export type TimeOffCrew = {
  id: string;
  name: string;
  join_date: string | null;
  photo_url: string | null;
  /** Resigned or inactive as of today: not offered for new time off. */
  left?: boolean;
};

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const secondary = { color: "var(--mp-colors-text-secondary)" };
const stop = (e: MouseEvent) => e.stopPropagation();

/** "4 Dec 2026", "4 Dec 2026, half day" or "4 Dec 2026 – 6 Dec 2026". */
export function timeOffDates(start: string, end: string, halfDay = false) {
  if (halfDay) return `${formatDate(start)}, half day`;
  return start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;
}

const DURATION_OPTIONS = [
  { value: "full", label: "Full day" },
  { value: "half", label: "Half day" },
];

/** The page's two views, in the title row: the requests and the balances. */
export function TimeOffTabs({ current }: { current: "requests" | "balances" }) {
  const router = useRouter();
  return (
    <PageTabs>
      <Tabs
        hasBorder={false}
        items={[
          { value: "requests", label: "Requests" },
          { value: "balances", label: "Balances" },
        ]}
        value={current}
        onChange={(v) => router.push(v === "balances" ? "/hr/time-off?tab=balances" : "/hr/time-off")}
      />
    </PageTabs>
  );
}

/** Add (no `req`) or edit one time off request. */
function TimeOffFormModal({
  req,
  crew,
  policies,
  requests,
  adjustments = [],
  today,
  open,
  onClose,
}: {
  req?: TimeOffRequestWithRelations;
  crew: TimeOffCrew[];
  policies: TimeOffPolicy[];
  requests: TimeOffRequestWithRelations[];
  adjustments?: TimeOffAdjustment[];
  today: string;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = !!req;
  const [pending, start] = useTransition();
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [policyId, setPolicyId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [half, setHalf] = useState(false);
  const [status, setStatus] = useState<Status>("pending");
  const [errors, setErrors] = useState<{ crew?: string; policy?: string; start?: string; end?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Load the request's values (or blanks) each time the modal opens.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setEmployeeId(req?.employee_id ?? null);
      setPolicyId(req?.policy_id ?? null);
      setStartDate(req?.start_date.slice(0, 10) ?? "");
      setEndDate(req?.end_date.slice(0, 10) ?? "");
      setReason(req?.reason ?? "");
      setHalf(req?.half_day ?? false);
      setStatus(req && req.status !== "cancelled" ? req.status : "pending");
      setErrors({});
      setServerError(null);
    }
  }

  // New requests pick from active policies; an edit keeps its own even if inactive.
  const policyOptions = policies
    .filter((p) => p.active || p.id === req?.policy_id)
    .map((p) => ({ value: p.id, label: p.name }));
  const policy = policies.find((p) => p.id === policyId);
  const person = crew.find((c) => c.id === employeeId);
  // Half a day is only on offer where the policy allows it.
  const isHalf = half && !!policy?.allow_half_day;

  // What the picked crew has left on the picked policy, in the year of the leave.
  let balanceHint: string | undefined;
  if (policy && person) {
    const asOf = startDate || today;
    const year = Number(asOf.slice(0, 4));
    const own = requests.filter((r) => r.employee_id === person.id && r.policy_id === policy.id && r.id !== req?.id);
    const b = balanceFor(
      policy,
      person,
      own,
      year,
      asOf,
      adjustments.filter((a) => a.employee_id === person.id && a.policy_id === policy.id),
    );
    balanceHint =
      b.remaining === null
        ? allowanceLabel(policy)
        : `${dayCount(Math.max(0, b.remaining))} left of ${formatDays((b.entitled ?? 0) + b.carried + b.adjusted)} in ${year}`;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!employeeId) next.crew = "You must select crew";
    if (!policyId) next.policy = "You must select policy";
    if (!startDate) next.start = "You must fill in start date";
    if (!isHalf) {
      if (!endDate) next.end = "You must fill in end date";
      else if (startDate && endDate < startDate) next.end = "End date can't be before start date";
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    start(async () => {
      const input = {
        employee_id: employeeId!,
        policy_id: policyId!,
        start_date: startDate,
        end_date: isHalf ? startDate : endDate,
        half_day: isHalf,
        reason,
        status,
      };
      const res = req ? await updateTimeOffRequest(req.id, input) : await createTimeOffRequest(input);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Time off updated" : "Time off added");
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={onClose} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          {isEdit ? "Edit time off" : "New time off"}
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSubmit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormRow>
                <FormControl label="Crew" isRequired isInvalid={!!errors.crew} errorMessage={errors.crew}>
                  <Autocomplete
                    placeholder="Select crew"
                    value={employeeId}
                    isFullWidth
                    isInvalid={!!errors.crew}
                    onChange={(v) => {
                      setEmployeeId(v);
                      setErrors((p) => ({ ...p, crew: undefined }));
                    }}
                    // Crew who have left aren't offered; an edit keeps its own crew.
                    options={crew.filter((c) => !c.left || c.id === req?.employee_id).map((c) => ({ value: c.id, label: c.name }))}
                  />
                </FormControl>
                <FormControl label="Policy" isRequired isInvalid={!!errors.policy} errorMessage={errors.policy} helpText={balanceHint}>
                  <Autocomplete
                    placeholder="Select policy"
                    value={policyId}
                    isFullWidth
                    isSearchable={false}
                    isInvalid={!!errors.policy}
                    onChange={(v) => {
                      setPolicyId(v);
                      setErrors((p) => ({ ...p, policy: undefined }));
                    }}
                    options={policyOptions}
                  />
                </FormControl>
              </FormRow>
              <FormRow>
                <FormControl label={isHalf ? "Date" : "Start date"} htmlFor="to-start" isRequired isInvalid={!!errors.start} errorMessage={errors.start}>
                  <DatePicker
                    id="to-start"
                    value={startDate}
                    isInvalid={!!errors.start}
                    onChange={(v) => {
                      setStartDate(v);
                      // A one-day leave is the common case: follow the start date.
                      if (!endDate || endDate < v) setEndDate(v);
                      setErrors((p) => ({ ...p, start: undefined, end: undefined }));
                    }}
                  />
                </FormControl>
                {!isHalf && (
                  <FormControl label="End date" htmlFor="to-end" isRequired isInvalid={!!errors.end} errorMessage={errors.end}>
                    <DatePicker
                      id="to-end"
                      value={endDate}
                      min={startDate || undefined}
                      isInvalid={!!errors.end}
                      onChange={(v) => {
                        setEndDate(v);
                        setErrors((p) => ({ ...p, end: undefined }));
                      }}
                    />
                  </FormControl>
                )}
              </FormRow>
              <FormRow>
                <FormControl label="Status" htmlFor="to-status">
                  <Select id="to-status" value={status} isFullWidth onChange={(e) => setStatus(e.target.value as Status)} options={STATUS_OPTIONS} />
                </FormControl>
                {policy?.allow_half_day && (
                  <FormControl label="Duration" htmlFor="to-duration">
                    <Select
                      id="to-duration"
                      value={half ? "half" : "full"}
                      isFullWidth
                      onChange={(e) => setHalf(e.target.value === "half")}
                      options={DURATION_OPTIONS}
                    />
                  </FormControl>
                )}
              </FormRow>
              <FormControl label="Reason" htmlFor="to-reason">
                <Textarea id="to-reason" rows={2} value={reason} isFullWidth onChange={(e) => setReason(e.target.value)} />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                {isEdit ? "Save changes" : "Save"}
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

/** `today` is the Jakarta date, YYYY-MM-DD. */
type FormData = {
  crew: TimeOffCrew[];
  policies: TimeOffPolicy[];
  requests: TimeOffRequestWithRelations[];
  /** Every manual balance adjustment, for the balance shown under the policy. */
  adjustments?: TimeOffAdjustment[];
  today: string;
};

/** "New time off": the title bar's create button with its own form modal. */
export function NewTimeOffButton({ variant = "primary", ...data }: FormData & { variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New time off
      </Button>
      <TimeOffFormModal {...data} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Time off requests: review (approve / reject) inline, edit and delete from the row menu. */
export function TimeOffRequestManager({
  requests,
  crew,
  policies,
  adjustments,
  today,
  canCreate,
  canEdit,
  canDelete,
}: FormData & { canCreate: boolean; canEdit: boolean; canDelete: boolean }) {
  const hasActions = canEdit || canDelete;
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const statusFilter = params.get("status");
  const policyFilter = params.get("policy");
  const crewFilter = params.get("crew");
  const filtered = requests.filter(
    (r) =>
      (!q || (r.employees?.name ?? "").toLowerCase().includes(q)) &&
      (!statusFilter || r.status === statusFilter) &&
      (!policyFilter || r.policy_id === policyFilter) &&
      (!crewFilter || r.employee_id === crewFilter),
  );
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    crew: { type: "text", value: (r) => r.employees?.name },
    policy: { type: "text", value: (r) => r.policy?.name },
    dates: { type: "date", value: (r) => r.start_date },
    days: { type: "number", value: (r) => r.days },
    reason: { type: "text", value: (r) => r.reason },
    status: { type: "text", value: (r) => TIME_OFF_STATUS_LABEL[r.status] },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [editReq, setEditReq] = useState<TimeOffRequestWithRelations | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [cancelReq, setCancelReq] = useState<TimeOffRequestWithRelations | null>(null);

  // Who else is off on the same dates: a small team can't lose two people on one shift.
  const othersOff = useMemo(() => {
    const live = requests.filter((r) => r.status === "pending" || r.status === "approved");
    const out = new Map<string, string[]>();
    for (const r of live) {
      const names = new Set<string>();
      for (const o of live) {
        if (o.employee_id !== r.employee_id && rangesOverlap(r.start_date, r.end_date, o.start_date, o.end_date)) {
          names.add(o.employees?.name ?? "crew");
        }
      }
      if (names.size) out.set(r.id, [...names]);
    }
    return out;
  }, [requests]);

  function review(id: string, next: "approved" | "rejected" | "cancelled") {
    if (pending) return;
    setReviewing(`${id}|${next}`);
    start(async () => {
      const res = await setTimeOffRequestStatus(id, next);
      setReviewing(null);
      if (!res.ok) {
        // No field to show it next to: a system failure (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(next === "approved" ? "Approved" : next === "rejected" ? "Rejected" : "Time off cancelled");
      setCancelReq(null);
      router.refresh();
    });
  }

  function handleDelete() {
    if (!deleteId) return;
    start(async () => {
      const res = await deleteTimeOffRequest(deleteId);
      if (!res.ok) {
        // The delete itself failed — no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Time off request deleted");
      setDeleteId(null);
      router.refresh();
    });
  }

  if (requests.length === 0) {
    return (
      <EmptyState
        title="No time off"
        description="Time off requests will appear here."
        action={canCreate ? <NewTimeOffButton crew={crew} policies={policies} requests={requests} adjustments={adjustments} today={today} variant="secondary" /> : undefined}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        left={
          <>
            <UrlFilterSelect param="status" placeholder="Status" isSearchable={false} options={[...STATUS_OPTIONS, { value: "cancelled", label: "Cancelled" }]} />
            <UrlFilterSelect param="policy" placeholder="Policy" isSearchable={false} options={policies.map((p) => ({ value: p.id, label: p.name }))} />
            <UrlFilterSelect param="crew" placeholder="Crew" options={crew.map((c) => ({ value: c.id, label: c.name }))} />
          </>
        }
        right={<UrlSearchInput label="Search time off" />}
      />
      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or filter."
          action={
            <Button variant="secondary" href="/hr/time-off">
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("crew", "Crew")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("policy", "Policy")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("dates", "Dates")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("days", "Days")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("reason", "Reason")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
                {hasActions && <TableHeaderCell aria-label="Actions" />}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((r) => {
                const name = r.employees?.name ?? "crew";
                const others = othersOff.get(r.id);
                return (
                  <TableRow key={r.id}>
                    <TableCell>{r.employees ? <CrewAvatarName id={r.employee_id} name={r.employees.name} photoUrl={r.employees.photo_url} /> : "—"}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">{r.policy?.name ?? "—"}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {timeOffDates(r.start_date, r.end_date, r.half_day)}
                      {others && (
                        <Text as="span" size="body-small" style={{ ...secondary, display: "block", whiteSpace: "normal" }}>
                          Also off: {others.join(", ")}
                        </Text>
                      )}
                    </TableCell>
                    <TableCell align="right">{formatDays(r.days)}</TableCell>
                    <TableCell>{r.reason || "—"}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {r.status === "pending" && canEdit ? (
                        <ButtonGroup>
                          <Button
                            variant="secondary"
                            isLoading={reviewing === `${r.id}|approved`}
                            aria-label={`Approve time off for ${name}`}
                            onClick={() => review(r.id, "approved")}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="ghost"
                            isLoading={reviewing === `${r.id}|rejected`}
                            aria-label={`Reject time off for ${name}`}
                            onClick={() => review(r.id, "rejected")}
                          >
                            Reject
                          </Button>
                        </ButtonGroup>
                      ) : (
                        <Badge color={badgeColor(r.status)}>{TIME_OFF_STATUS_LABEL[r.status]}</Badge>
                      )}
                    </TableCell>
                    {hasActions && (
                      <TableCell align="right" onClick={stop}>
                        {/* Decided once: pending can be approved, rejected, edited or
                            deleted; approved can only be cancelled; rejected and
                            cancelled are final (owner, 2026-12-04). */}
                        {r.status === "pending" && (
                          <RowActions
                            label={`Actions for ${name}'s time off`}
                            groups={[
                              [
                                { label: "Approve", onClick: () => review(r.id, "approved"), hidden: !canEdit },
                                { label: "Reject", onClick: () => review(r.id, "rejected"), hidden: !canEdit },
                              ],
                              [{ label: "Edit", hidden: !canEdit, onClick: () => setEditReq(r) }],
                              [{ label: "Delete", hidden: !canDelete, onClick: () => setDeleteId(r.id) }],
                            ]}
                          />
                        )}
                        {r.status === "approved" && canEdit && (
                          <RowActions
                            label={`Actions for ${name}'s time off`}
                            groups={[[{ label: "Cancel time off", onClick: () => setCancelReq(r) }]]}
                          />
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}

      <TimeOffFormModal
        req={editReq ?? undefined}
        crew={crew}
        policies={policies}
        requests={requests}
        adjustments={adjustments}
        today={today}
        open={!!editReq}
        onClose={() => setEditReq(null)}
      />

      <DeleteConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object="time off request"
        confirmLabel="Delete time off request"
      />

      <Modal isOpen={!!cancelReq} onClose={() => setCancelReq(null)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Cancel {cancelReq?.employees?.name ? `${cancelReq.employees.name}’s` : "this"} time off?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <Text>
              The approved days go back to their balance. The request stays in the list as Cancelled and can&rsquo;t be
              approved again; the crew can send a new request.
            </Text>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setCancelReq(null)}>
                Keep time off
              </Button>
              <Button isLoading={pending} onClick={() => cancelReq && review(cancelReq.id, "cancelled")}>
                Cancel time off
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}

/** The year a balance view shows, and the date carried days are judged on: today, or the end of a past year. */
function useBalanceYear(today: string) {
  const thisYear = Number(today.slice(0, 4));
  const params = useSearchParams();
  const year = Number(params.get("year")) || thisYear;
  const asOf = year === thisYear ? today : year < thisYear ? `${year}-12-31` : `${year}-01-01`;
  return { thisYear, year, asOf, q: (params.get("q") ?? "").trim().toLowerCase() };
}

function YearFilter({ thisYear }: { thisYear: number }) {
  return (
    <UrlFilterSelect
      param="year"
      placeholder={String(thisYear)}
      isSearchable={false}
      options={[thisYear - 1, thisYear + 1].map((y) => ({ value: String(y), label: String(y) }))}
    />
  );
}

const balancesHref = (policyId: string, year: number, thisYear: number) =>
  `/hr/time-off/balances/${policyId}${year === thisYear ? "" : `?year=${year}`}`;

/** The Balances tab: each time off policy with its totals for the year. A policy opens its crew and their balances. */
export function TimeOffBalances({ crew, policies, requests, today }: FormData) {
  const router = useRouter();
  const { thisYear, year, q } = useBalanceYear(today);

  const rows = useMemo(
    () =>
      policies
        .map((policy) => {
          const own = requests.filter((r) => r.policy_id === policy.id && Number(r.start_date.slice(0, 4)) === year);
          const sum = (status: string) => own.filter((r) => r.status === status).reduce((n, r) => n + r.days, 0);
          // Crew who have left aren't counted: they no longer show in the policy's balances.
          const assigned = crew.filter((c) => !c.left && policyApplies(policy, c)).length;
          return { policy, assigned, used: sum("approved"), pending: sum("pending") };
        })
        // An inactive policy only shows where it was used.
        .filter((row) => row.policy.active || row.used > 0 || row.pending > 0)
        .filter((row) => !q || row.policy.name.toLowerCase().includes(q) || row.policy.code.toLowerCase().includes(q))
        .sort((a, b) => Number(b.policy.is_default) - Number(a.policy.is_default) || a.policy.name.localeCompare(b.policy.name)),
    [crew, policies, requests, year, q],
  );
  const { rows: sorted, sortHead } = useTableSort(rows, {
    policy: { type: "text", value: (r) => r.policy.name },
    code: { type: "text", value: (r) => r.policy.code },
    // Days a year, else the per-request cap; no limit sorts last.
    balance: {
      type: "number",
      value: (r) => (r.policy.allowance_type === "yearly" ? (r.policy.days ?? 0) : r.policy.max_days_per_request),
    },
    assigned: { type: "number", value: (r) => r.assigned },
    used: { type: "number", value: (r) => r.used },
    pending: { type: "number", value: (r) => r.pending },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  if (policies.length === 0) {
    return <EmptyState title="No balances" description="Balances will appear here once you have a time off policy." />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar left={<YearFilter thisYear={thisYear} />} right={<UrlSearchInput label="Search policies" />} />
      {rows.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or year."
          action={
            <Button variant="secondary" href="/hr/time-off?tab=balances">
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("policy", "Policy")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("code", "Code")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("balance", "Balance")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("assigned", "Assigned crew")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("used", "Used")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("pending", "Pending")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map(({ policy, assigned, used, pending }) => {
                const href = balancesHref(policy.id, year, thisYear);
                return (
                  <TableRow key={policy.id} interactive onClick={() => router.push(href)}>
                    <TableCell className="pxl-datatable__td--nowrap">
                      <TextLink
                        href={href}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          router.push(href);
                        }}
                      >
                        {policy.name}
                      </TextLink>
                    </TableCell>
                    <TableCell>{policy.code}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">{allowanceLabel(policy)}</TableCell>
                    <TableCell align="right">{assigned}</TableCell>
                    <TableCell align="right">{formatDays(used)}</TableCell>
                    <TableCell align="right">{formatDays(pending)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
    </div>
  );
}

/** One policy's balances: what each assigned crew has taken and has left in a calendar year. */
export function TimeOffPolicyBalances({
  policy,
  crew,
  requests,
  adjustments,
  today,
  canEdit,
}: {
  policy: TimeOffPolicy;
  crew: TimeOffCrew[];
  /** This policy's requests. */
  requests: TimeOffRequestWithRelations[];
  /** This policy's manual balance adjustments. */
  adjustments: TimeOffAdjustment[];
  today: string;
  canEdit: boolean;
}) {
  const { thisYear, year, asOf, q } = useBalanceYear(today);
  const limited = policy.allowance_type === "yearly";
  // Only a policy with a balance has something to adjust.
  const canAdjust = canEdit && limited;
  const [adjusting, setAdjusting] = useState<{ crew: TimeOffCrew; remaining: number } | null>(null);

  const rows = useMemo(() => {
    const byCrew = new Map<string, TimeOffRequestWithRelations[]>();
    for (const r of requests) byCrew.set(r.employee_id, [...(byCrew.get(r.employee_id) ?? []), r]);
    const adjustmentsByCrew = new Map<string, TimeOffAdjustment[]>();
    for (const a of adjustments) adjustmentsByCrew.set(a.employee_id, [...(adjustmentsByCrew.get(a.employee_id) ?? []), a]);
    return crew
      .filter((c) => policyApplies(policy, c) && (!q || c.name.toLowerCase().includes(q)))
      .map((c) => {
        const balance = balanceFor(policy, c, byCrew.get(c.id) ?? [], year, asOf, adjustmentsByCrew.get(c.id) ?? []);
        const from = eligibleFrom(policy, c);
        return { crew: c, balance, waitingUntil: from && from > `${year}-12-31` ? from : null };
      });
  }, [crew, policy, requests, adjustments, q, year, asOf]);
  const { rows: sorted, sortHead } = useTableSort(rows, {
    crew: { type: "text", value: (r) => r.crew.name },
    balance: { type: "number", value: (r) => r.balance.entitled ?? policy.days },
    carried: { type: "number", value: (r) => r.balance.carried },
    adjusted: { type: "number", value: (r) => r.balance.adjusted },
    used: { type: "number", value: (r) => r.balance.used },
    pending: { type: "number", value: (r) => r.balance.pending },
    remaining: { type: "number", value: (r) => r.balance.remaining ?? 0 },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const base = `/hr/time-off/balances/${policy.id}`;

  if (!crew.some((c) => policyApplies(policy, c))) {
    return (
      <EmptyState
        title="No crew assigned"
        description="Assign crew to this policy to see their balances."
        action={
          <Button variant="secondary" href={`/hr/time-off-policies/${policy.id}`}>
            Open policy
          </Button>
        }
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar left={<YearFilter thisYear={thisYear} />} right={<UrlSearchInput label="Search crew" />} />
      {rows.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or year."
          action={
            <Button variant="secondary" href={base}>
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("crew", "Crew")}</TableHeaderCell>
                {limited && <TableHeaderCell>{sortHead("balance", "Balance")}</TableHeaderCell>}
                {limited && <TableHeaderCell align="right">{sortHead("carried", "Carried over")}</TableHeaderCell>}
                {limited && <TableHeaderCell align="right">{sortHead("adjusted", "Adjusted")}</TableHeaderCell>}
                <TableHeaderCell align="right">{sortHead("used", "Used")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("pending", "Pending")}</TableHeaderCell>
                {limited && <TableHeaderCell align="right">{sortHead("remaining", "Remaining")}</TableHeaderCell>}
                {canAdjust && <TableHeaderCell aria-label="Actions" />}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map(({ crew: c, balance, waitingUntil }) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <CrewAvatarName id={c.id} name={c.name} photoUrl={c.photo_url} />
                  </TableCell>
                  {limited && (
                    <TableCell className="pxl-datatable__td--nowrap">
                      {balance.entitled !== null && !waitingUntil && balance.entitled !== policy.days
                        ? `${dayCount(balance.entitled)} this year, prorated`
                        : allowanceLabel(policy)}
                      {waitingUntil && (
                        <Text as="span" size="body-small" style={{ ...secondary, display: "block" }}>
                          Available from {formatDate(waitingUntil)}
                        </Text>
                      )}
                    </TableCell>
                  )}
                  {limited && <TableCell align="right">{formatDays(balance.carried)}</TableCell>}
                  {limited && <TableCell align="right">{signedDays(balance.adjusted)}</TableCell>}
                  <TableCell align="right">{formatDays(balance.used)}</TableCell>
                  <TableCell align="right">{formatDays(balance.pending)}</TableCell>
                  {limited && <TableCell align="right">{formatDays(balance.remaining ?? 0)}</TableCell>}
                  {canAdjust && (
                    <TableCell align="right" onClick={stop}>
                      <RowActions
                        label={`Actions for ${c.name}'s balance`}
                        groups={[[{ label: "Adjust balance", onClick: () => setAdjusting({ crew: c, remaining: balance.remaining ?? 0 }) }]]}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
      <AdjustBalanceModal policy={policy} target={adjusting} today={today} onClose={() => setAdjusting(null)} />
    </div>
  );
}

/** "+3" / "-1" / "0": the net of a balance's manual adjustments. */
const signedDays = (n: number) => `${n > 0 ? "+" : n < 0 ? "-" : ""}${formatDays(Math.abs(n))}`;

/** Add days to, or take days off, one crew's balance on a policy. Open while `target` is set. */
function AdjustBalanceModal({
  policy,
  target,
  today,
  onClose,
}: {
  policy: TimeOffPolicy;
  target: { crew: TimeOffCrew; remaining: number } | null;
  today: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [direction, setDirection] = useState<"add" | "deduct">("add");
  const [days, setDays] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ days?: string; date?: string; note?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Start from a blank form each time it opens for a crew.
  const [shown, setShown] = useState<string | null>(null);
  const targetId = target?.crew.id ?? null;
  if (targetId !== shown) {
    setShown(targetId);
    if (targetId) {
      setDirection("add");
      setDays("");
      setDate(today);
      setNote("");
      setErrors({});
      setServerError(null);
    }
  }

  const amount = Number(days.replace(",", ".")) || 0;
  const change = direction === "add" ? amount : -amount;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!target) return;
    const next: typeof errors = {};
    if (!(amount > 0)) next.days = "You must fill in days";
    else if (!Number.isInteger(amount * 2)) next.days = "Use whole or half days";
    if (!date) next.date = "You must fill in date";
    if (!note.trim()) next.note = "You must fill in note";
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    start(async () => {
      const res = await createTimeOffAdjustment({
        employee_id: target.crew.id,
        policy_id: policy.id,
        adjustment_date: date,
        days: change,
        note: note.trim(),
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Balance adjusted");
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={!!target} onClose={onClose} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          Adjust balance
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSubmit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <InfoList
                rows={[
                  { label: "Crew", value: target?.crew.name },
                  { label: "Policy", value: policy.name },
                  { label: "Remaining balance", value: dayCount(target?.remaining ?? 0) },
                ]}
              />
              <FormRow>
                <FormControl label="Adjustment" htmlFor="adj-direction">
                  <Select
                    id="adj-direction"
                    value={direction}
                    isFullWidth
                    onChange={(e) => setDirection(e.target.value as "add" | "deduct")}
                    options={[
                      { value: "add", label: "Add days" },
                      { value: "deduct", label: "Deduct days" },
                    ]}
                  />
                </FormControl>
                <FormControl
                  label="Days"
                  htmlFor="adj-days"
                  isRequired
                  isInvalid={!!errors.days}
                  errorMessage={errors.days}
                  helpText={amount > 0 ? `Balance after: ${dayCount((target?.remaining ?? 0) + change)}` : undefined}
                >
                  <Input
                    id="adj-days"
                    inputMode="decimal"
                    suffix="days"
                    hasAddonBackground
                    value={days}
                    isFullWidth
                    isInvalid={!!errors.days}
                    onChange={(e) => {
                      setDays(e.target.value.replace(/[^0-9.,]/g, ""));
                      setErrors((p) => ({ ...p, days: undefined }));
                    }}
                  />
                </FormControl>
              </FormRow>
              <FormRow>
                <FormControl
                  label="Date"
                  htmlFor="adj-date"
                  isRequired
                  isInvalid={!!errors.date}
                  errorMessage={errors.date}
                  helpText={date ? `Counts toward the ${date.slice(0, 4)} balance.` : undefined}
                >
                  <DatePicker
                    id="adj-date"
                    value={date}
                    isInvalid={!!errors.date}
                    onChange={(v) => {
                      setDate(v);
                      setErrors((p) => ({ ...p, date: undefined }));
                    }}
                  />
                </FormControl>
              </FormRow>
              <FormControl label="Note" htmlFor="adj-note" isRequired isInvalid={!!errors.note} errorMessage={errors.note}>
                <Textarea
                  id="adj-note"
                  rows={2}
                  value={note}
                  isFullWidth
                  isInvalid={!!errors.note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setErrors((p) => ({ ...p, note: undefined }));
                  }}
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                Save adjustment
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
