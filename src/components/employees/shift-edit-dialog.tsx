"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  Autocomplete,
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Text,
  toast,
} from "@/pixel";

type ActionResult = { ok: true; id?: string } | { ok: false; error: string };
type ShiftOption = { id: string; name: string; start_time: string | null; end_time: string | null; active?: boolean };

function shiftLabel(s: ShiftOption) {
  const base = s.start_time && s.end_time ? `${s.name} (${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)})` : s.name;
  return s.active === false ? `${base} · Inactive` : base;
}

/** No-time default shifts (Day off / No schedule / Unpaid) first, then the rest
 *  alphabetical by name, then by start time. */
function sortShifts(shifts: ShiftOption[]) {
  const rank = (s: ShiftOption) => (s.start_time ? 1 : 0);
  return [...shifts].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      a.name.localeCompare(b.name) ||
      (a.start_time ?? "").localeCompare(b.start_time ?? ""),
  );
}

/** Pick the shift for one crew on one day (attendance, crew detail, schedule grid). */
export function ShiftEditDialog({
  shifts,
  currentShiftId,
  contextLabel,
  open,
  onOpenChange,
  onSave,
  onSaved,
}: {
  shifts: ShiftOption[];
  currentShiftId: string | null;
  contextLabel?: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSave: (shiftId: string | null) => Promise<ActionResult>;
  onSaved?: () => void;
}) {
  const [value, setValue] = useState<string | null>(currentShiftId);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Reset the pick to the cell's shift each time the dialog opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValue(currentShiftId);
      setServerError(null);
    }
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await onSave(value);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Shift updated");
      onOpenChange(false);
      onSaved?.();
    });
  }

  return (
    <Modal isOpen={open} onClose={() => onOpenChange(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          Change shift
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSave} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <Text>{contextLabel ?? "Pick a shift for this day. Choose Day off if the crew isn't working."}</Text>
              <FormControl label="Shift">
                <Autocomplete
                  placeholder="Shift"
                  value={value}
                  onChange={setValue}
                  isClearable
                  options={sortShifts(shifts).map((s) => ({ value: s.id, label: shiftLabel(s) }))}
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                Save changes
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
