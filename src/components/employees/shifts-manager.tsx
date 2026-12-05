"use client";

import { useState, useTransition, type CSSProperties, type FormEvent, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  EmptyState,
  FilterBar,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  badgeColor,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { Check, Plus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { createShift, updateShift, deleteShift, setShiftActive } from "@/app/actions/shifts";
import type { Shift } from "@/lib/supabase/types";
import { SHIFT_COLORS, nextShiftColor, shiftColorToken, type ShiftColor } from "@/lib/shift-color";

const hue = (token: string) => ({ "--pxl-shift-hue": token }) as CSSProperties;

/** The shift's colour: a row of round swatches, one radio each. */
function ShiftColorPicker({ value, onChange }: { value: ShiftColor; onChange: (c: ShiftColor) => void }) {
  return (
    <fieldset className="pxl-shift-swatches" aria-label="Color">
      {SHIFT_COLORS.map((c) => (
        <label key={c.value} className="pxl-shift-swatch" style={hue(c.token)} title={c.label}>
          <input
            type="radio"
            name="shift-color"
            value={c.value}
            aria-label={c.label}
            checked={value === c.value}
            onChange={() => onChange(c.value)}
          />
          {value === c.value && <Check size={16} aria-hidden="true" />}
        </label>
      ))}
    </fieldset>
  );
}

const LOCKED_SHIFTS = ["Day off", "Unpaid", "No schedule"];

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const stop = (e: MouseEvent) => e.stopPropagation();

/** "07:00:00" -> "07:00" */
function hhmm(t: string | null) {
  return t ? t.slice(0, 5) : "";
}

/** minutes -> "1h 30m" / "45m" / "None" */
function breakLabel(min: number) {
  if (!min) return "None";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ");
}

/** Create (no `shift`) or edit a shift: name, start, end, break. */
function ShiftFormModal({
  shift,
  open,
  onClose,
  usedColors = [],
}: {
  shift?: Shift;
  open: boolean;
  onClose: () => void;
  /** The other shifts' colours, so a new shift starts with the least-used one. */
  usedColors?: (string | null)[];
}) {
  const router = useRouter();
  const isEdit = !!shift;
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [breakMinutes, setBreakMinutes] = useState("0");
  const [color, setColor] = useState<ShiftColor>(SHIFT_COLORS[0].value);
  const [errors, setErrors] = useState<{ name?: string; start?: string; end?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Load the shift's values (or blanks) each time the modal opens.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName(shift?.name ?? "");
      setStartTime(hhmm(shift?.start_time ?? null));
      setEndTime(hhmm(shift?.end_time ?? null));
      setBreakMinutes(String(shift?.break_minutes ?? 0));
      setColor(
        SHIFT_COLORS.some((c) => c.value === shift?.color) ? (shift!.color as ShiftColor) : nextShiftColor(usedColors),
      );
      setErrors({});
      setServerError(null);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "You must fill in shift name";
    if (!startTime) next.start = "You must fill in start time";
    if (!endTime) next.end = "You must fill in end time";
    setErrors(next);
    if (next.name || next.start || next.end) return;
    start(async () => {
      const input = { name: name.trim(), start_time: startTime, end_time: endTime, break_minutes: Number(breakMinutes) || 0, color };
      const res = shift ? await updateShift(shift.id, input) : await createShift(input);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Shift updated" : "Shift created");
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={onClose} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          {isEdit ? "Edit shift" : "New shift"}
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSubmit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <Text>
                Name the shift and set when it starts, ends, and how long the break is. The break can be taken anytime
                within the shift hours.
              </Text>
              <FormControl label="Shift name" htmlFor="shift-name" isRequired isInvalid={!!errors.name} errorMessage={errors.name}>
                <Input
                  id="shift-name"
                  value={name}
                  isFullWidth
                  autoFocus
                  isInvalid={!!errors.name}
                  onChange={(e) => setName(e.target.value)}
                />
              </FormControl>
              <FormRow>
                <FormControl label="Start time" htmlFor="shift-start" isRequired isInvalid={!!errors.start} errorMessage={errors.start}>
                  <Input
                    id="shift-start"
                    type="time"
                    value={startTime}
                    isFullWidth
                    isInvalid={!!errors.start}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </FormControl>
                <FormControl label="End time" htmlFor="shift-end" isRequired isInvalid={!!errors.end} errorMessage={errors.end}>
                  <Input
                    id="shift-end"
                    type="time"
                    value={endTime}
                    isFullWidth
                    isInvalid={!!errors.end}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </FormControl>
              </FormRow>
              <FormControl label="Break (minutes)" htmlFor="shift-break">
                <Input
                  id="shift-break"
                  inputMode="numeric"
                  value={breakMinutes}
                  isFullWidth
                  onChange={(e) => setBreakMinutes(cleanDecimal(e.target.value, true))}
                />
              </FormControl>
              <FormControl label="Color" isRequired>
                <ShiftColorPicker value={color} onChange={setColor} />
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

/** "New shift": the title bar's create button with its own form modal. */
export function NewShiftButton({
  variant = "primary",
  usedColors,
}: {
  variant?: "primary" | "secondary";
  usedColors?: (string | null)[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New shift
      </Button>
      <ShiftFormModal open={open} onClose={() => setOpen(false)} usedColors={usedColors} />
    </>
  );
}

type ModalState = { type: "edit"; shift: Shift } | { type: "delete"; shift: Shift } | { type: "deactivate"; shift: Shift } | null;

/** The shifts list: status + search filters, the table, and its row actions. */
export function ShiftsManager({
  shifts,
  canCreate,
  canEdit,
  canDelete,
}: {
  shifts: Shift[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const hasActions = canEdit || canDelete;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [modal, setModal] = useState<ModalState>(null);

  // Filter bar state (client-side; the shift list is small).
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const visibleShifts = shifts
    .filter((s) => {
      const statusOk = !statusFilter || (statusFilter === "active" ? s.active !== false : s.active === false);
      const nameOk = s.name.toLowerCase().includes(query.trim().toLowerCase());
      return statusOk && nameOk;
    })
    // No-time defaults (Day off / No schedule / Unpaid) first, then by name, then time.
    .sort(
      (a, b) =>
        (a.start_time ? 1 : 0) - (b.start_time ? 1 : 0) ||
        a.name.localeCompare(b.name) ||
        (a.start_time ?? "").localeCompare(b.start_time ?? ""),
    );
  const { rows: sorted, sortHead } = useTableSort(visibleShifts, {
    name: { type: "text", value: (s) => s.name },
    // HH:MM:SS sorts in time order as text.
    start: { type: "text", value: (s) => s.start_time },
    end: { type: "text", value: (s) => s.end_time },
    break: { type: "number", value: (s) => (!s.start_time && !s.end_time ? null : (s.break_minutes ?? 0)) },
    status: {
      type: "text",
      value: (s) => (LOCKED_SHIFTS.includes(s.name) ? null : s.active === false ? "Inactive" : "Active"),
    },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  function handleDelete() {
    if (modal?.type !== "delete") return;
    const id = modal.shift.id;
    start(async () => {
      const res = await deleteShift(id);
      if (!res.ok) {
        // The delete itself failed — no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Shift deleted");
      setModal(null);
      router.refresh();
    });
  }

  function setActive(shift: Shift, active: boolean) {
    start(async () => {
      const res = await setShiftActive(shift.id, active);
      if (!res.ok) {
        // No field to show it next to: a system failure (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(active ? "Shift activated" : "Shift marked inactive");
      setModal(null);
      router.refresh();
    });
  }

  if (shifts.length === 0) {
    return (
      <EmptyState
        title="No shifts"
        description="Shifts will appear here."
        action={canCreate ? <NewShiftButton variant="secondary" usedColors={[]} /> : undefined}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        left={
          <Autocomplete
            placeholder="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            isSearchable={false}
            isClearable
            options={STATUS_OPTIONS}
          />
        }
        right={
          <Input
            variant="search"
            aria-label="Search shifts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
            style={{ minWidth: "var(--mp-sizes-56)" }}
          />
        }
      />

      {visibleShifts.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or status."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setStatusFilter(null);
                setQuery("");
              }}
            >
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("name", "Shift name")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("start", "Start time")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("end", "End time")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("break", "Break")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
                {hasActions && <TableHeaderCell aria-label="Actions" />}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((shift) => {
                const dayOff = !shift.start_time && !shift.end_time;
                const locked = LOCKED_SHIFTS.includes(shift.name);
                return (
                  <TableRow key={shift.id}>
                    <TableCell>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                        {shiftColorToken(shift.color) && (
                          <span className="pxl-shift-dot" style={hue(shiftColorToken(shift.color)!)} aria-hidden="true" />
                        )}
                        {shift.name}
                        {locked && <Badge color={badgeColor("default")}>Default</Badge>}
                      </span>
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">{shift.start_time ? hhmm(shift.start_time) : "—"}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">{shift.end_time ? hhmm(shift.end_time) : "—"}</TableCell>
                    <TableCell>{dayOff ? "—" : breakLabel(shift.break_minutes ?? 0)}</TableCell>
                    <TableCell>
                      {locked ? (
                        "—"
                      ) : shift.active === false ? (
                        <Badge color={badgeColor("inactive")}>Inactive</Badge>
                      ) : (
                        <Badge color={badgeColor("active")}>Active</Badge>
                      )}
                    </TableCell>
                    {hasActions && (
                      <TableCell align="right" onClick={stop}>
                        {!locked && (
                          <RowActions
                            label={`Actions for ${shift.name}`}
                            groups={[
                              [
                                { label: "Edit", hidden: !canEdit, onClick: () => setModal({ type: "edit", shift }) },
                                shift.active === false
                                  ? { label: "Mark as active", hidden: !canEdit, onClick: () => !pending && setActive(shift, true) }
                                  : { label: "Mark as inactive", hidden: !canEdit, onClick: () => setModal({ type: "deactivate", shift }) },
                              ],
                              [{ label: "Delete", hidden: !canDelete, onClick: () => setModal({ type: "delete", shift }) }],
                            ]}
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

      <ShiftFormModal
        shift={modal?.type === "edit" ? modal.shift : undefined}
        open={modal?.type === "edit"}
        usedColors={shifts.map((s) => s.color)}
        onClose={() => setModal(null)}
      />

      <DeleteConfirmModal
        isOpen={modal?.type === "delete"}
        onClose={() => setModal(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object="shift"
        title={`Delete ${modal?.type === "delete" ? modal.shift.name : "shift"}?`}
        description="This shift will no longer be available for attendance. Deleted shifts cannot be restored."
        confirmLabel="Delete shift"
      />

      {/* Deactivate confirmation */}
      <Modal
        isOpen={modal?.type === "deactivate"}
        onClose={() => setModal(null)}
        size="md"
        isCloseOnEsc={false}
        isCloseOnOverlayClick={false}
      >
        <ModalContent>
          <ModalHeader>
            Mark {modal?.type === "deactivate" ? modal.shift.name : "shift"} inactive?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <Text>
              Crew won&rsquo;t see this shift when clocking in on the crew app. Existing attendance already using it stays
              unchanged, and you can reactivate it anytime.
            </Text>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setModal(null)}>
                Cancel
              </Button>
              <Button isLoading={pending} onClick={() => modal?.type === "deactivate" && setActive(modal.shift, false)}>
                Mark inactive
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
