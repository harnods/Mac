"use client";

import { useState, useTransition, type FormEvent, type MouseEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  DatePicker,
  Autocomplete,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  EmptyState,
  FormControl,
  FormRow,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  badgeColor,
  toast,
  usePagedRows,
  FilterBar,
  UrlSearchInput,
  UrlFilterSelect,
  useTableSort,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { OVERTIME_STATUS_LABEL, OvertimeReasons } from "@/components/employees/crew-overtime-panel";
import {
  createOvertimeRequest,
  updateOvertimeRequest,
  setOvertimeRequestStatus,
  deleteOvertimeRequest,
} from "@/app/actions/overtime-request";
import { formatDate } from "@/lib/format";
import { formatTime, formatMinutes } from "@/lib/attendance";
import type { OvertimeRequestWithCrew } from "@/lib/supabase/types";
import { CrewAvatarName } from "@/components/shared/crew-name";

type Status = "pending" | "approved" | "rejected";
type Crew = { id: string; name: string }[];

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const stop = (e: MouseEvent) => e.stopPropagation();

/** Add (no `req`) or edit one overtime request. */
function OvertimeFormModal({
  req,
  crew,
  open,
  onClose,
}: {
  req?: OvertimeRequestWithCrew;
  crew: Crew;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = !!req;
  const [pending, start] = useTransition();
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [workDate, setWorkDate] = useState("");
  const [clockIn, setClockIn] = useState("");
  const [clockOut, setClockOut] = useState("");
  const [breakMinutes, setBreakMinutes] = useState("0");
  const [reasonIn, setReasonIn] = useState("");
  const [reasonOut, setReasonOut] = useState("");
  const [status, setStatus] = useState<Status>("pending");
  const [errors, setErrors] = useState<{ crew?: string; date?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Load the request's values (or blanks) each time the modal opens.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setEmployeeId(req?.employee_id ?? null);
      setWorkDate(req ? req.work_date.slice(0, 10) : "");
      setClockIn(req?.clock_in ? req.clock_in.slice(0, 5) : "");
      setClockOut(req?.clock_out ? req.clock_out.slice(0, 5) : "");
      setBreakMinutes(String(req?.break_minutes ?? 0));
      setReasonIn(req?.reason_in ?? req?.reason ?? "");
      setReasonOut(req?.reason_out ?? "");
      setStatus(req && req.status !== "cancelled" ? req.status : "pending");
      setErrors({});
      setServerError(null);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!employeeId) next.crew = "You must select crew";
    if (!workDate) next.date = "You must fill in date";
    setErrors(next);
    if (next.crew || next.date) return;
    start(async () => {
      const input = {
        employee_id: employeeId!,
        work_date: workDate,
        clock_in: clockIn,
        clock_out: clockOut,
        break_minutes: Number(breakMinutes) || 0,
        reason_in: reasonIn,
        reason_out: reasonOut,
        status,
      };
      const res = req ? await updateOvertimeRequest(req.id, input) : await createOvertimeRequest(input);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Overtime updated" : "Overtime added");
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={onClose} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          {isEdit ? "Edit overtime" : "New overtime"}
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSubmit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl label="Crew" isRequired isInvalid={!!errors.crew} errorMessage={errors.crew}>
                <Autocomplete
                  placeholder="Select crew"
                  value={employeeId}
                  isInvalid={!!errors.crew}
                  onChange={(v) => {
                    setEmployeeId(v);
                    setErrors((p) => ({ ...p, crew: undefined }));
                  }}
                  options={crew.map((c) => ({ value: c.id, label: c.name }))}
                />
              </FormControl>
              <FormRow>
                <FormControl label="Date" htmlFor="ot-date" isRequired isInvalid={!!errors.date} errorMessage={errors.date}>
                  <DatePicker
                    id="ot-date"
                    value={workDate}
                    isInvalid={!!errors.date}
                    onChange={(v) => {
                      setWorkDate(v);
                      setErrors((p) => ({ ...p, date: undefined }));
                    }}
                  />
                </FormControl>
                <FormControl label="Status" htmlFor="ot-status">
                  <Select
                    id="ot-status"
                    value={status}
                    isFullWidth
                    onChange={(e) => setStatus(e.target.value as Status)}
                    options={STATUS_OPTIONS}
                  />
                </FormControl>
              </FormRow>
              <FormRow columns={3}>
                <FormControl label="Clock in" htmlFor="ot-in">
                  <Input id="ot-in" type="time" value={clockIn} isFullWidth onChange={(e) => setClockIn(e.target.value)} />
                </FormControl>
                <FormControl label="Clock out" htmlFor="ot-out">
                  <Input id="ot-out" type="time" value={clockOut} isFullWidth onChange={(e) => setClockOut(e.target.value)} />
                </FormControl>
                <FormControl label="Break (min)" htmlFor="ot-break">
                  <Input
                    id="ot-break"
                    inputMode="numeric"
                    value={breakMinutes}
                    isFullWidth
                    onChange={(e) => setBreakMinutes(cleanDecimal(e.target.value, true))}
                  />
                </FormControl>
              </FormRow>
              <FormControl label="Reason (clock in)" htmlFor="ot-reason-in">
                <Textarea id="ot-reason-in" rows={2} value={reasonIn} isFullWidth onChange={(e) => setReasonIn(e.target.value)} />
              </FormControl>
              <FormControl label="Reason (clock out)" htmlFor="ot-reason-out">
                <Textarea id="ot-reason-out" rows={2} value={reasonOut} isFullWidth onChange={(e) => setReasonOut(e.target.value)} />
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

/** "New overtime": the title bar's create button with its own form modal. */
export function NewOvertimeButton({ crew, variant = "primary" }: { crew: Crew; variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New overtime
      </Button>
      <OvertimeFormModal crew={crew} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Overtime requests: review (approve / reject) inline, edit and delete from the row menu. */
export function OvertimeRequestManager({
  requests,
  crew,
  canCreate,
  canEdit,
  canDelete,
}: {
  requests: OvertimeRequestWithCrew[];
  crew: Crew;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const hasActions = canEdit || canDelete;
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const statusFilter = params.get("status");
  const crewFilter = params.get("crew");
  const filtered = requests.filter(
    (r) =>
      (!q || (r.employees?.name ?? "").toLowerCase().includes(q)) &&
      (!statusFilter || r.status === statusFilter) &&
      (!crewFilter || r.employee_id === crewFilter),
  );
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    crew: { type: "text", value: (r) => r.employees?.name },
    date: { type: "date", value: (r) => r.work_date },
    clockIn: { type: "date", value: (r) => r.clock_in },
    clockOut: { type: "date", value: (r) => r.clock_out },
    break: { type: "number", value: (r) => (r.clock_in ? r.break_minutes : null) },
    duration: { type: "number", value: (r) => r.hours || null },
    reason: { type: "text", value: (r) => r.reason_in ?? r.reason ?? r.reason_out },
    status: { type: "text", value: (r) => OVERTIME_STATUS_LABEL[r.status] },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [editReq, setEditReq] = useState<OvertimeRequestWithCrew | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [cancelReq, setCancelReq] = useState<OvertimeRequestWithCrew | null>(null);

  function review(id: string, next: "approved" | "rejected" | "cancelled") {
    if (pending) return;
    setReviewing(`${id}|${next}`);
    start(async () => {
      const res = await setOvertimeRequestStatus(id, next);
      setReviewing(null);
      if (!res.ok) {
        // No field to show it next to: a system failure (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(next === "approved" ? "Approved" : next === "rejected" ? "Rejected" : "Overtime cancelled");
      setCancelReq(null);
      router.refresh();
    });
  }

  function handleDelete() {
    if (!deleteId) return;
    start(async () => {
      const res = await deleteOvertimeRequest(deleteId);
      if (!res.ok) {
        // The delete itself failed — no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Overtime request deleted");
      setDeleteId(null);
      router.refresh();
    });
  }

  if (requests.length === 0) {
    return (
      <EmptyState
        title="No overtime"
        description="Overtime will appear here."
        action={canCreate ? <NewOvertimeButton crew={crew} variant="secondary" /> : undefined}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        left={
          <>
            <UrlFilterSelect
              param="status"
              placeholder="Status"
              isSearchable={false}
              options={[
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "rejected", label: "Rejected" },
                { value: "cancelled", label: "Cancelled" },
              ]}
            />
            <UrlFilterSelect param="crew" placeholder="Crew" options={crew.map((c) => ({ value: c.id, label: c.name }))} />
          </>
        }
        right={<UrlSearchInput label="Search overtime" />}
      />
      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or filter."
          action={
            <Button variant="secondary" href="/hr/overtime">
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
              <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("clockIn", "Clock in")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("clockOut", "Clock out")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("break", "Break")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("duration", "Duration")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("reason", "Reason")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
              {hasActions && <TableHeaderCell aria-label="Actions" />}
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((r) => {
              const name = r.employees?.name ?? "crew";
              return (
                <TableRow key={r.id}>
                  <TableCell>{r.employees ? <CrewAvatarName id={r.employee_id} name={r.employees.name} photoUrl={r.employees.photo_url} /> : "—"}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatDate(r.work_date)}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatTime(r.clock_in) || "—"}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatTime(r.clock_out) || "—"}</TableCell>
                  <TableCell align="right">{r.clock_in ? `${r.break_minutes}m` : "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {r.hours ? formatMinutes(Math.round(r.hours * 60)) : "—"}
                  </TableCell>
                  <TableCell>
                    <OvertimeReasons reasonIn={r.reason_in ?? r.reason} reasonOut={r.reason_out} />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {r.status === "pending" && canEdit ? (
                      <ButtonGroup>
                        <Button
                          variant="secondary"
                          isLoading={reviewing === `${r.id}|approved`}
                          aria-label={`Approve overtime for ${name}`}
                          onClick={() => review(r.id, "approved")}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="ghost"
                          isLoading={reviewing === `${r.id}|rejected`}
                          aria-label={`Reject overtime for ${name}`}
                          onClick={() => review(r.id, "rejected")}
                        >
                          Reject
                        </Button>
                      </ButtonGroup>
                    ) : (
                      <Badge color={badgeColor(r.status)}>{OVERTIME_STATUS_LABEL[r.status]}</Badge>
                    )}
                  </TableCell>
                  {hasActions && (
                    <TableCell align="right" onClick={stop}>
                      {/* Decided once: pending can be approved, rejected, edited or
                          deleted; approved can only be cancelled; rejected and
                          cancelled are final (owner, 2026-12-04). */}
                      {r.status === "pending" && (
                        <RowActions
                          label={`Actions for ${name}'s overtime`}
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
                          label={`Actions for ${name}'s overtime`}
                          groups={[[{ label: "Cancel overtime", onClick: () => setCancelReq(r) }]]}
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

      <OvertimeFormModal req={editReq ?? undefined} crew={crew} open={!!editReq} onClose={() => setEditReq(null)} />

      <DeleteConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object="overtime request"
        confirmLabel="Delete overtime request"
      />

      <Modal isOpen={!!cancelReq} onClose={() => setCancelReq(null)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Cancel {cancelReq?.employees?.name ? `${cancelReq.employees.name}\u2019s` : "this"} overtime?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <Text>
              These hours won&rsquo;t be paid in payroll. The request stays in the list as Cancelled and can&rsquo;t be
              approved again; the crew can send a new request.
            </Text>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setCancelReq(null)}>
                Keep overtime
              </Button>
              <Button isLoading={pending} onClick={() => cancelReq && review(cancelReq.id, "cancelled")}>
                Cancel overtime
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
