"use client";

import { useState, useTransition, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Autocomplete,
  Banner,
  Button,
  ButtonGroup,
  FormActions,
  FormControl,
  FormRow,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Radio,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  toast,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { createRosterPattern, updateRosterPattern } from "@/app/actions/schedule";
import { createShift } from "@/app/actions/shifts";
import { CrewName } from "@/components/shared/crew-name";

type ShiftOpt = { id: string; name: string; start_time: string | null; end_time: string | null; active: boolean };

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function todayISO() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}
function shiftLabel(s: ShiftOpt) {
  return s.start_time && s.end_time ? `${s.name} (${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)})` : s.name;
}

/** The crew column stays put while the weekdays scroll sideways. */
const stickyHead: CSSProperties = { left: 0, zIndex: 2 };
const stickyCell: CSSProperties = {
  position: "sticky",
  left: 0,
  zIndex: 1,
  background: "var(--mp-colors-background-stage)",
  borderRight: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
};
const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };

/**
 * The weekly roster builder (a planning grid, not a list): crew down the side,
 * Mon–Sun across, a shift picker in every cell. Saving creates a pattern, or —
 * when editing — asks whether the change rewrites the whole pattern or starts a
 * new version from a date.
 */
export function RosterBuilder({
  crew,
  shifts,
  patternId,
  initialName = "",
  initialEffective,
  initialCells,
}: {
  crew: { id: string; name: string }[];
  shifts: ShiftOpt[];
  patternId?: string;
  initialName?: string;
  initialEffective?: string;
  initialCells?: Record<string, string>;
}) {
  const router = useRouter();
  const isEdit = !!patternId;
  const [name, setName] = useState(initialName);
  const [eff, setEff] = useState(initialEffective ?? todayISO());
  const [cells, setCells] = useState<Record<string, string>>(initialCells ?? {});
  const [pending, start] = useTransition();
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scope, setScope] = useState<"effective" | "from">("effective");
  const [applyFrom, setApplyFrom] = useState(todayISO());
  const [effError, setEffError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [scopeError, setScopeError] = useState<string | null>(null);

  // Locally-extendable shift list so quick-added shifts appear immediately.
  const [shiftList, setShiftList] = useState<ShiftOpt[]>(shifts);
  const [addOpen, setAddOpen] = useState(false);
  const [aName, setAName] = useState("");
  const [aStart, setAStart] = useState("");
  const [aEnd, setAEnd] = useState("");
  const [aBreak, setABreak] = useState("0");
  const [addErrors, setAddErrors] = useState<{ name?: string; start?: string; end?: string; server?: string }>({});

  function openAdd() {
    setAName("");
    setAStart("");
    setAEnd("");
    setABreak("0");
    setAddErrors({});
    setAddOpen(true);
  }

  function addShift(e: FormEvent) {
    e.preventDefault();
    const next: typeof addErrors = {};
    if (!aName.trim()) next.name = "You must fill in shift name";
    if (!aStart) next.start = "You must fill in start time";
    if (!aEnd) next.end = "You must fill in end time";
    setAddErrors(next);
    if (next.name || next.start || next.end) return;
    start(async () => {
      const res = await createShift(
        { name: aName.trim(), start_time: aStart, end_time: aEnd, break_minutes: Number(aBreak) || 0 },
        { revalidate: false },
      );
      if (!res.ok) {
        setAddErrors({ server: res.error });
        return;
      }
      setShiftList((prev) => [...prev, { id: res.id!, name: aName.trim(), start_time: aStart, end_time: aEnd, active: true }]);
      toast.success("Shift created");
      setAddOpen(false);
      setAName("");
      setAStart("");
      setAEnd("");
      setABreak("0");
    });
  }

  // No-time defaults (Day off / No schedule / Unpaid) first, then the rest.
  const options = [...shiftList]
    .filter((s) => s.active !== false)
    .sort(
      (a, b) =>
        (a.start_time ? 1 : 0) - (b.start_time ? 1 : 0) ||
        a.name.localeCompare(b.name) ||
        (a.start_time ?? "").localeCompare(b.start_time ?? ""),
    );
  const pickerOptions = options.map((s) => ({ value: s.id, label: shiftLabel(s) }));

  const key = (emp: string, wd: number) => `${emp}|${wd}`;
  const set = (emp: string, wd: number, val: string) => setCells((p) => ({ ...p, [key(emp, wd)]: val }));

  function collectCells() {
    const arr: { employeeId: string; weekday: number; shiftId: string }[] = [];
    for (const c of crew) {
      for (let w = 0; w < 7; w++) {
        const v = cells[key(c.id, w)];
        if (v) arr.push({ employeeId: c.id, weekday: w, shiftId: v });
      }
    }
    return arr;
  }

  function save(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!eff) {
      setEffError("You must fill in effective date");
      return;
    }
    if (collectCells().length === 0) {
      setFormError("Set at least one shift in the schedule.");
      return;
    }
    // Editing an existing pattern: ask how the change should apply.
    if (isEdit) {
      setScope("effective");
      setApplyFrom(todayISO());
      setScopeError(null);
      setScopeOpen(true);
      return;
    }
    start(async () => {
      const res = await createRosterPattern({ name, effectiveDate: eff, cells: collectCells() });
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      toast.success("Shift schedule created");
      router.push("/hr/schedule-patterns");
      router.refresh();
    });
  }

  function saveEdit() {
    const cellsArr = collectCells();
    start(async () => {
      const res =
        scope === "from"
          ? await createRosterPattern({ name, effectiveDate: applyFrom, cells: cellsArr })
          : await updateRosterPattern(patternId!, { name, effectiveDate: eff, cells: cellsArr });
      if (!res.ok) {
        setScopeError(res.error);
        return;
      }
      toast.success(scope === "from" ? "New schedule created from that date" : "Shift schedule updated");
      setScopeOpen(false);
      router.push("/hr/schedule-patterns");
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={save} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {formError && <Banner variant="danger">{formError}</Banner>}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--mp-spacing-6)" }}>
          <div style={{ width: "var(--mp-sizes-56)" }}>
            <FormControl label="Effective date" htmlFor="eff" isRequired isInvalid={!!effError} errorMessage={effError}>
              <DatePicker
                id="eff"
                value={eff}
                isInvalid={!!effError}
                onChange={(v) => {
                  setEff(v);
                  setEffError(null);
                }}
              />
            </FormControl>
          </div>
          <div style={{ width: "var(--mp-sizes-65)" }}>
            <FormControl label="Name (optional)" htmlFor="pname">
              <Input id="pname" value={name} isFullWidth onChange={(e) => setName(e.target.value)} />
            </FormControl>
          </div>
          <div style={{ marginLeft: "auto" }}>
            <Button type="button" variant="secondary" leftIcon={<Plus size={20} aria-hidden="true" />} onClick={openAdd}>
              New shift
            </Button>
          </div>
        </div>

        <Text style={secondary}>
          Set each crew&rsquo;s weekly shifts. It repeats every week from the effective date until the next schedule.
        </Text>

        <Table aria-label="Weekly shifts">
          <TableHead>
            <TableRow>
              <TableHeaderCell style={stickyHead}>Crew</TableHeaderCell>
              {WD.map((d) => (
                <TableHeaderCell key={d}>{d}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {crew.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="pxl-datatable__td--nowrap" style={stickyCell}>
                  <CrewName id={c.id} name={c.name} />
                </TableCell>
                {WD.map((d, w) => (
                  <TableCell key={d} style={{ minWidth: "var(--mp-spacing-40)" }}>
                    <Autocomplete
                      placeholder="—"
                      value={cells[key(c.id, w)] || null}
                      onChange={(v) => set(c.id, w, v ?? "")}
                      isClearable
                      options={pickerOptions}
                      emptyText="No shifts found"
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {crew.length === 0 && (
              <TableRow>
                <TableCell colSpan={8}>
                  <Text style={secondary}>No crew.</Text>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <FormActions>
          <Button type="button" variant="ghost" onClick={() => router.push(isEdit ? "/hr/schedule-patterns" : "/hr/schedule")}>
            Cancel
          </Button>
          <Button type="submit" isLoading={pending && !scopeOpen && !addOpen}>
            {isEdit ? "Save changes" : "Save"}
          </Button>
        </FormActions>
      </form>

      {/* Quick-add a shift without leaving the schedule */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            New shift
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={addShift} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {addErrors.server && <Banner variant="danger">{addErrors.server}</Banner>}
                <Text>Create a shift without leaving the schedule. It becomes available in the pickers immediately.</Text>
                <FormControl label="Shift name" htmlFor="a-name" isRequired isInvalid={!!addErrors.name} errorMessage={addErrors.name}>
                  <Input
                    id="a-name"
                    value={aName}
                    isFullWidth
                    autoFocus
                    isInvalid={!!addErrors.name}
                    onChange={(e) => setAName(e.target.value)}
                  />
                </FormControl>
                <FormRow>
                  <FormControl label="Start time" htmlFor="a-start" isRequired isInvalid={!!addErrors.start} errorMessage={addErrors.start}>
                    <Input
                      id="a-start"
                      type="time"
                      value={aStart}
                      isFullWidth
                      isInvalid={!!addErrors.start}
                      onChange={(e) => setAStart(e.target.value)}
                    />
                  </FormControl>
                  <FormControl label="End time" htmlFor="a-end" isRequired isInvalid={!!addErrors.end} errorMessage={addErrors.end}>
                    <Input
                      id="a-end"
                      type="time"
                      value={aEnd}
                      isFullWidth
                      isInvalid={!!addErrors.end}
                      onChange={(e) => setAEnd(e.target.value)}
                    />
                  </FormControl>
                </FormRow>
                <FormControl label="Break (minutes)" htmlFor="a-break">
                  <Input
                    id="a-break"
                    inputMode="numeric"
                    value={aBreak}
                    isFullWidth
                    onChange={(e) => setABreak(cleanDecimal(e.target.value, true))}
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={pending}>
                  Save
                </Button>
              </ButtonGroup>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* Editing: from when the change applies */}
      <Modal isOpen={scopeOpen} onClose={() => setScopeOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Apply these changes
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {scopeError && <Banner variant="danger">{scopeError}</Banner>}
              <Text>Choose from when this edit should take effect.</Text>
              <div role="radiogroup" aria-label="Apply from" style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
                <Radio
                  name="scope"
                  checked={scope === "effective"}
                  onChange={() => setScope("effective")}
                  label={`Whole schedule (from ${eff})`}
                  description="Rewrites this pattern from its effective date."
                />
                <Radio
                  name="scope"
                  checked={scope === "from"}
                  onChange={() => setScope("from")}
                  label="From a specific date onward"
                  description="Keeps earlier days unchanged; starts a new version from this date."
                />
                {scope === "from" && (
                  <FormControl label="Apply from" htmlFor="apply-from">
                    <DatePicker isFullWidth={false} id="apply-from" value={applyFrom} min={eff} onChange={setApplyFrom} />
                  </FormControl>
                )}
              </div>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setScopeOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveEdit} isLoading={pending}>
                Apply
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
