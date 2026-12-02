"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  FormRow,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Textarea,
  toast,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { createAttendance, updateAttendance } from "@/app/actions/attendance";
import type { AttendanceFormData } from "@/app/actions/attendance";
import type { AttendanceWithRelations } from "@/lib/supabase/types";

type Props = {
  formData: AttendanceFormData;
  record?: AttendanceWithRelations;
  /** Renders its own "New …" button that opens the dialog (the list page's title bar). */
  triggerLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function todayJakarta() {
  // en-CA gives YYYY-MM-DD
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/** Record or edit one crew's attendance for a day. */
export function AttendanceFormDialog({ formData, record, triggerLabel, open: controlledOpen, onOpenChange }: Props) {
  const router = useRouter();
  const isEdit = !!record;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [crewError, setCrewError] = useState<string | null>(null);

  const [employeeId, setEmployeeId] = useState<string | null>(record?.employee_id ?? null);
  const [shiftId, setShiftId] = useState<string | null>(record?.shift_id ?? null);
  const [workDate, setWorkDate] = useState(record?.work_date ?? todayJakarta());
  const [clockIn, setClockIn] = useState(record?.clock_in?.slice(0, 5) ?? "");
  const [clockOut, setClockOut] = useState(record?.clock_out?.slice(0, 5) ?? "");
  const [breakMinutes, setBreakMinutes] = useState(String(record?.break_minutes ?? 0));
  const [note, setNote] = useState(record?.note ?? "");

  function reset() {
    setServerError(null);
    setCrewError(null);
    if (isEdit) return;
    setEmployeeId(null);
    setShiftId(null);
    setWorkDate(todayJakarta());
    setClockIn("");
    setClockOut("");
    setBreakMinutes("0");
    setNote("");
  }

  function close() {
    setOpen(false);
    reset();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);
    if (!employeeId) {
      setCrewError("You must select crew");
      return;
    }
    start(async () => {
      const input = {
        employee_id: employeeId,
        shift_id: shiftId,
        work_date: workDate,
        clock_in: clockIn,
        clock_out: clockOut,
        break_minutes: Number(breakMinutes) || 0,
        note,
      };
      const res = isEdit ? await updateAttendance(record.id, input) : await createAttendance(input);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Attendance updated" : "Attendance recorded");
      reset();
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      {triggerLabel && (
        <Button leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
          {triggerLabel}
        </Button>
      )}
      <Modal isOpen={open} onClose={close} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            {isEdit ? "Edit attendance" : "New attendance"}
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={handleSubmit} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {serverError && <Banner variant="danger">{serverError}</Banner>}
                <FormControl label="Crew" isRequired isInvalid={!!crewError} errorMessage={crewError}>
                  <Autocomplete
                    placeholder="Select crew"
                    value={employeeId}
                    isInvalid={!!crewError}
                    onChange={(v) => {
                      setEmployeeId(v);
                      setCrewError(null);
                    }}
                    // New attendance: active crew only. Editing keeps the record's crew.
                    options={formData.crew
                      .filter((c) => c.active || c.id === record?.employee_id)
                      .map((c) => ({ value: c.id, label: c.name, description: c.jobPosition ?? undefined }))}
                  />
                </FormControl>
                <FormRow>
                  <FormControl label="Date" htmlFor="att-date">
                    <Input id="att-date" type="date" value={workDate} isFullWidth onChange={(e) => setWorkDate(e.target.value)} />
                  </FormControl>
                  <FormControl label="Shift">
                    <Autocomplete
                      placeholder="No shift"
                      value={shiftId}
                      isClearable
                      onChange={setShiftId}
                      options={formData.shifts.map((s) => ({
                        value: s.id,
                        label:
                          s.start_time && s.end_time
                            ? `${s.name} (${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)})`
                            : s.name,
                      }))}
                    />
                  </FormControl>
                </FormRow>
                <FormRow>
                  <FormControl label="Clock in" htmlFor="att-in">
                    <Input id="att-in" type="time" value={clockIn} isFullWidth onChange={(e) => setClockIn(e.target.value)} />
                  </FormControl>
                  <FormControl label="Clock out" htmlFor="att-out">
                    <Input id="att-out" type="time" value={clockOut} isFullWidth onChange={(e) => setClockOut(e.target.value)} />
                  </FormControl>
                </FormRow>
                <FormControl label="Break (minutes)" htmlFor="att-break">
                  <Input
                    id="att-break"
                    inputMode="numeric"
                    value={breakMinutes}
                    isFullWidth
                    onChange={(e) => setBreakMinutes(cleanDecimal(e.target.value, true))}
                  />
                </FormControl>
                <FormControl label="Note" htmlFor="att-note">
                  <Textarea id="att-note" value={note} rows={2} isFullWidth onChange={(e) => setNote(e.target.value)} />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={close}>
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
    </>
  );
}
