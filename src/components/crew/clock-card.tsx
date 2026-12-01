"use client";

import { useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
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
  SegmentedControl,
  Text,
  Textarea,
  toast,
} from "@/pixel";
import {
  clockIn, clockOut, breakStart, breakEnd,
  clockInOvertime, clockOutOvertime, overtimeBreakStart, overtimeBreakEnd,
} from "@/app/actions/crew-self";
import type { MyContext, PunchGeo, LateInfo } from "@/app/actions/crew-self";
import { LateClockInSheet } from "@/components/crew/late-clock-in-sheet";

const REASON_REQUIRED = "Isi alasan overtime dulu.";

const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const stack: CSSProperties = { display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" };
const panel: CSSProperties = {
  border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
  borderRadius: "var(--pxl-radius-md)",
  padding: "var(--mp-spacing-3)",
  textAlign: "center",
};

function hhmm(t: string | null | undefined) {
  return t ? t.slice(0, 5) : "";
}

/** Best-effort current GPS position; resolves null if unavailable or denied. */
function getGeo(): Promise<PunchGeo> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    );
  });
}

/** The status panel: what the crew is doing right now. */
function Status({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <div style={{ ...panel, padding: "var(--mp-spacing-5)" }}>
      <Text as="p" size="body" style={muted}>
        {label}
      </Text>
      <Text as="p" size="h1" weight="semiBold" style={{ fontVariantNumeric: "tabular-nums" }}>
        {value}
      </Text>
      {sub && (
        <Text as="p" size="body" style={{ ...muted, marginTop: "var(--mp-spacing-1)" }}>
          {sub}
        </Text>
      )}
    </div>
  );
}

/** A required overtime-reason field (Indonesian copy, as the crew app speaks). */
function ReasonField({
  id,
  label,
  value,
  onChange,
  error,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  disabled?: boolean;
}) {
  return (
    <FormControl
      label={label}
      htmlFor={id}
      isRequired
      isInvalid={!!error}
      errorMessage={error}
      helpText="Contoh: bantu event / extra shift / stock opname"
    >
      <Textarea
        id={id}
        rows={2}
        isFullWidth
        isInvalid={!!error}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </FormControl>
  );
}

export function ClockCard({ context }: { context: MyContext }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // Which action is running, so only its button spins.
  const [busy, setBusy] = useState<string | null>(null);
  const assigned = context.scheduledShift;
  const isWorkingDay = !!assigned?.start_time; // Day off / No schedule have no times
  const eligible = context.overtimeEligible;

  const t = context.today;
  const openShift = !!t && !!t.clock_in && !t.clock_out;
  const onShiftBreak = openShift && !!t.break_start;
  const completed = !!t && !!t.clock_out;

  const openOt = context.openOvertime;
  const onOtBreak = !!openOt?.break_start;

  const blocked = !context.onStoreNetwork;

  // Picker: which kind of punch to start. Default to the shift when scheduled.
  const [punchType, setPunchType] = useState<"shift" | "overtime">(isWorkingDay ? "shift" : "overtime");
  const [otReasonIn, setOtReasonIn] = useState("");
  const [otReasonOut, setOtReasonOut] = useState("");
  const [reasonInError, setReasonInError] = useState<string | null>(null);
  const [reasonOutError, setReasonOutError] = useState<string | null>(null);
  const [confirmClockOut, setConfirmClockOut] = useState(false);
  const [lateInfo, setLateInfo] = useState<LateInfo | null>(null);
  const [lateOpen, setLateOpen] = useState(false);

  const canShift = isWorkingDay;
  const canOvertime = eligible;
  const windowBlocked = context.overtimeWindowBlocked;

  const loading = (key: string) => pending && busy === key;

  function run(key: string, fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) {
    setBusy(key);
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        // A refused punch (network, location, time window): no field to show it on.
        toast.error(res.error ?? "Something went wrong"); // pixel-police-allow-toast-error
        return;
      }
      toast.success(ok);
      setOtReasonIn(""); setOtReasonOut("");
      router.refresh();
    });
  }

  // Clock in for the assigned shift; if the crew is late, pop the summary sheet.
  function doClockIn() {
    setBusy("clock-in");
    start(async () => {
      const res = await clockIn(await getGeo());
      if (!res.ok) {
        toast.error(res.error ?? "Something went wrong"); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Clocked in");
      if (res.late) { setLateInfo(res.late); setLateOpen(true); }
      router.refresh();
    });
  }

  function doClockOutOvertime() {
    if (!otReasonOut.trim()) { setReasonOutError(REASON_REQUIRED); return; }
    run("ot-clock-out", async () => clockOutOvertime(otReasonOut, await getGeo()), "Overtime clocked out");
  }

  // Start overtime. If a shift is still clocked in, the server asks us to
  // confirm clocking it out first (autoClose runs the whole thing atomically).
  function startOvertime(autoClose: boolean) {
    if (!otReasonIn.trim()) { setReasonInError(REASON_REQUIRED); return; }
    setBusy(autoClose ? "ot-confirm" : "ot-clock-in");
    start(async () => {
      const res = await clockInOvertime(otReasonIn, await getGeo(), { autoCloseShift: autoClose });
      if (!res.ok) {
        if (res.needsShiftClockOut) { setConfirmClockOut(true); return; }
        toast.error(res.error ?? "Something went wrong"); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Overtime clocked in");
      setOtReasonIn(""); setConfirmClockOut(false);
      router.refresh();
    });
  }

  const setReasonIn = (v: string) => { setOtReasonIn(v); setReasonInError(null); };
  const setReasonOut = (v: string) => { setOtReasonOut(v); setReasonOutError(null); };

  return (
    <div style={{ ...stack, gap: "var(--mp-spacing-5)" }}>
      {blocked && (
        <Banner variant="warning">
          Kamu tidak terhubung ke wifi toko — clock in/out dinonaktifkan.
          <Text as="span" size="body-small" style={{ display: "block", marginTop: "var(--mp-spacing-1)" }}>
            IP kamu: <span style={{ fontVariantNumeric: "tabular-nums" }}>{context.detectedIp ?? "tidak terdeteksi"}</span>
          </Text>
        </Banner>
      )}

      {/* Status */}
      {openOt ? (
        onOtBreak ? (
          <Status label="Overtime — on break since" value={hhmm(openOt.break_start)} sub={`In since ${hhmm(openOt.clock_in)}`} />
        ) : (
          <Status label="Overtime — clocked in since" value={hhmm(openOt.clock_in)} sub="Overtime" />
        )
      ) : onShiftBreak ? (
        <Status
          label="On break since"
          value={hhmm(t!.break_start)}
          sub={`${t!.shifts?.name} · in since ${hhmm(t!.clock_in)}`}
        />
      ) : openShift ? (
        <Status label="Clocked in since" value={hhmm(t!.clock_in)} sub={t!.shifts?.name ?? "No shift"} />
      ) : completed ? (
        <Status
          label="Done for today"
          value={`${hhmm(t!.clock_in)}–${hhmm(t!.clock_out)}`}
          sub={`${t!.shifts?.name ?? "No shift"} · break ${t!.break_minutes}m`}
        />
      ) : (
        <Status label="Not clocked in" value="—" />
      )}

      {/* Actions. Footer groups stack full-width on a phone, the primary on top. */}
      {openOt ? (
        <div style={stack}>
          <ButtonGroup footer>
            {onOtBreak ? (
              <Button
                variant="primary"
                isLoading={loading("ot-break-end")}
                isDisabled={blocked || pending}
                onClick={() => run("ot-break-end", overtimeBreakEnd, "Break ended")}
              >
                End break
              </Button>
            ) : (
              <Button
                variant="secondary"
                isLoading={loading("ot-break-start")}
                isDisabled={blocked || pending}
                onClick={() => run("ot-break-start", overtimeBreakStart, "Break started")}
              >
                Start break
              </Button>
            )}
          </ButtonGroup>
          <ReasonField
            id="ot-reason-out"
            label="Alasan overtime (clock out)"
            value={otReasonOut}
            onChange={setReasonOut}
            error={reasonOutError}
          />
          <ButtonGroup footer>
            <Button
              variant="secondary"
              isLoading={loading("ot-clock-out")}
              isDisabled={blocked || pending}
              onClick={doClockOutOvertime}
            >
              Clock out overtime
            </Button>
          </ButtonGroup>
        </div>
      ) : openShift ? (
        <ButtonGroup footer>
          {/* Off the store network every punch is refused, so the shortcut is left out. */}
          {canOvertime && !onShiftBreak && !windowBlocked && !blocked && (
            <Button variant="ghost" onClick={() => setConfirmClockOut(true)}>
              Start overtime instead
            </Button>
          )}
          <Button
            variant="secondary"
            isLoading={loading("clock-out")}
            isDisabled={blocked || pending}
            onClick={() => run("clock-out", async () => clockOut(await getGeo()), "Clocked out")}
          >
            Clock out
          </Button>
          {onShiftBreak ? (
            <Button
              variant="primary"
              isLoading={loading("break-end")}
              isDisabled={blocked || pending}
              onClick={() => run("break-end", breakEnd, "Break ended")}
            >
              End break
            </Button>
          ) : (
            <Button
              variant="secondary"
              isLoading={loading("break-start")}
              isDisabled={blocked || pending}
              onClick={() => run("break-start", breakStart, "Break started")}
            >
              Start break
            </Button>
          )}
        </ButtonGroup>
      ) : (
        <div style={stack}>
          {/* What are we clocking in for? */}
          {canShift && canOvertime && (
            <SegmentedControl
              name="punch-type"
              ariaLabel="Clock in for"
              value={punchType}
              onChange={(v) => setPunchType(v as "shift" | "overtime")}
              options={[
                { value: "shift", label: "Shift" },
                { value: "overtime", label: "Overtime" },
              ]}
            />
          )}

          {(canShift && (!canOvertime || punchType === "shift")) ? (
            <>
              <div style={panel}>
                <Text as="span" size="body" style={muted}>Jadwal hari ini: </Text>
                <Text as="span" size="body" weight="semiBold">
                  {assigned!.name}
                  {assigned!.start_time && assigned!.end_time ? ` (${hhmm(assigned!.start_time)}–${hhmm(assigned!.end_time)})` : ""}
                </Text>
              </div>
              <ButtonGroup footer>
                <Button variant="primary" isLoading={loading("clock-in")} isDisabled={blocked || pending} onClick={doClockIn}>
                  Clock in
                </Button>
              </ButtonGroup>
            </>
          ) : canOvertime && (punchType === "overtime" || !canShift) ? (
            <>
              <ReasonField
                id="ot-reason-in"
                label="Alasan overtime (clock in)"
                value={otReasonIn}
                onChange={setReasonIn}
                error={confirmClockOut ? null : reasonInError}
                disabled={windowBlocked}
              />
              <ButtonGroup footer>
                <Button
                  variant="primary"
                  isLoading={loading("ot-clock-in")}
                  isDisabled={blocked || windowBlocked || pending}
                  onClick={() => startOvertime(false)}
                >
                  Clock in overtime
                </Button>
              </ButtonGroup>
              {windowBlocked && (
                <Text as="p" size="body-small" style={{ ...muted, textAlign: "center" }}>
                  Masih dalam jam shift — overtime bisa setelah shift selesai (atau clock out shift dulu).
                </Text>
              )}
            </>
          ) : (
            <div style={panel}>
              <Text as="p" size="body" style={muted}>
                {assigned ? `Hari ini ${assigned.name} — tidak ada jadwal kerja.` : "Kamu tidak dijadwalkan kerja hari ini."}
              </Text>
            </div>
          )}

          {completed && (
            <Text as="p" size="body-small" style={{ ...muted, textAlign: "center" }}>
              Clocking in again starts a new session.
            </Text>
          )}
        </div>
      )}

      {/* Clock out shift → start overtime confirm */}
      <Modal isOpen={confirmClockOut} onClose={() => setConfirmClockOut(false)} size="sm">
        <ModalContent>
          <ModalHeader>
            Mulai overtime?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              <Text as="p" size="body">
                Kamu masih clock in shift. Lanjut akan clock out shift kamu dulu, lalu mulai overtime.
              </Text>
              <ReasonField
                id="ot-confirm-reason"
                label="Alasan overtime (clock in)"
                value={otReasonIn}
                onChange={setReasonIn}
                error={reasonInError}
              />
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setConfirmClockOut(false)}>
                Cancel
              </Button>
              <Button variant="primary" isLoading={loading("ot-confirm")} onClick={() => startOvertime(true)}>
                Clock out shift &amp; start overtime
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <LateClockInSheet info={lateInfo} shiftName={assigned?.name} open={lateOpen} onOpenChange={setLateOpen} />
    </div>
  );
}
