"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  FormControl,
  FormRow,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  Text,
  Textarea,
  toast,
} from "@/pixel";
import { HIRING_STAGE_LABEL as STAGE_LABEL, type HiringStage } from "@/lib/recruitment";
import { setCandidateStage, hireCandidate, type HireComponent } from "@/app/actions/recruitment";

type CompRow = { checked: boolean; amount: string; rate_unit: "day" | "week" | "month" };
export type StageTarget = { id: string; name: string; stage: HiringStage; email?: string | null };

const RATE_OPTIONS = [
  { value: "day", label: "per day" },
  { value: "week", label: "per week" },
  { value: "month", label: "per month" },
];

const muted = { display: "block", color: "var(--mp-colors-text-secondary)" } as const;
/** Digits only, shown with id-ID thousands separators. */
// Digits only: the Rp Input shows the thousands dots itself.
const money = (raw: string) => raw.replace(/[^0-9]/g, "");

/** Stage changes shared by the pipeline board and the candidate detail page.
 *  Rejected asks for an optional reason, Hired asks for salary + payroll
 *  components; every other stage moves straight away. Render `dialogs`. */
export function useStageMove(hireComponents: HireComponent[]) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [rejectFor, setRejectFor] = useState<StageTarget | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [hireFor, setHireFor] = useState<StageTarget | null>(null);
  const [basicSalary, setBasicSalary] = useState("");
  const [comp, setComp] = useState<Record<string, CompRow>>({});
  const [loginEmail, setLoginEmail] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [hireError, setHireError] = useState<string | null>(null);

  function move(c: StageTarget, stage: HiringStage, reason?: string) {
    if (stage === c.stage && stage !== "rejected") return;
    start(async () => {
      const res = await setCandidateStage(c.id, stage, reason);
      if (!res.ok) {
        // A board drop or menu move has no field to show the failure under.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`Moved to ${STAGE_LABEL[stage]}`);
      router.refresh();
    });
  }

  function requestMove(c: StageTarget, stage: HiringStage) {
    if (stage === c.stage) return;
    if (stage === "rejected") { setRejectFor(c); setRejectReason(""); return; }
    if (stage === "hired") {
      setHireFor(c); setBasicSalary("");
      setLoginEmail(c.email ?? ""); setLoginError(null); setHireError(null);
      setComp(Object.fromEntries(hireComponents.map((h) => [h.id, { checked: false, amount: "", rate_unit: "month" as const }])));
      return;
    }
    move(c, stage);
  }

  function confirmReject() {
    if (!rejectFor) return;
    const c = rejectFor;
    const reason = rejectReason;
    setRejectFor(null);
    move(c, "rejected", reason);
  }

  function confirmHire() {
    if (!hireFor) return;
    const c = hireFor;
    const allowances = hireComponents
      .filter((h) => comp[h.id]?.checked)
      .map((h) => ({
        allowance_id: h.id,
        amount: h.isFormula ? 0 : Number((comp[h.id]?.amount ?? "").replace(/[^0-9]/g, "")) || 0,
        rate_unit: comp[h.id]?.rate_unit ?? "month",
        per_attendance: false,
      }));
    const basic = basicSalary ? Number(basicSalary.replace(/[^0-9]/g, "")) : null;
    // Every crew is a user: hiring creates their login.
    const login = loginEmail.trim();
    if (!login) { setLoginError("You must fill in login email"); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) { setLoginError("Enter a valid email"); return; }
    setHireError(null);
    start(async () => {
      const res = await hireCandidate(c.id, { basicSalary: basic, allowances, loginEmail: login });
      if (!res.ok) {
        if (/login email/i.test(res.error)) setLoginError(res.error);
        else setHireError(res.error);
        return;
      }
      setHireFor(null);
      toast.success(`${c.name} hired — added to crew`);
      router.refresh();
    });
  }

  const setRow = (id: string, row: CompRow) => setComp((s) => ({ ...s, [id]: row }));

  const dialogs = (
    <>
      {/* Reject reason (optional) */}
      <Modal isOpen={!!rejectFor} onClose={() => setRejectFor(null)} size="md">
        <ModalContent>
          <ModalHeader>
            Reject {rejectFor?.name}?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <FormControl label="Reason" htmlFor="reject-reason">
              <Textarea
                id="reject-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                isFullWidth
              />
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setRejectFor(null)}>
                Cancel
              </Button>
              <Button variant="danger" isLoading={pending} onClick={confirmReject}>
                Reject candidate
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Hire — set basic salary + payroll components, then create crew */}
      <Modal isOpen={!!hireFor} onClose={() => setHireFor(null)} size="lg">
        <ModalContent>
          <ModalHeader>
            Hire {hireFor?.name}
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {hireError && <Banner variant="danger">{hireError}</Banner>}
              <FormControl
                label="Login email"
                htmlFor="hire-login"
                isRequired
                isInvalid={!!loginError}
                errorMessage={loginError ?? undefined}
                helpText="Every crew is a user: they sign in to me.machimoto.cafe with this email. First password crew-2026."
              >
                <Input
                  id="hire-login"
                  type="email"
                  value={loginEmail}
                  isInvalid={!!loginError}
                  onChange={(e) => { setLoginEmail(e.target.value); setLoginError(null); }}
                  isFullWidth
                />
              </FormControl>
              <FormControl label="Basic salary" htmlFor="hire-salary">
                <Input
                  id="hire-salary"
                  inputMode="numeric"
                  prefix="Rp"
                  thousands={false}
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(money(e.target.value))}
                  isFullWidth
                />
              </FormControl>

              <FormControl label="Payroll components">
                {hireComponents.length === 0 ? (
                  <Text as="span" size="body-small" style={muted}>
                    No components defined.
                  </Text>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
                    {hireComponents.map((h) => {
                      const row = comp[h.id] ?? { checked: false, amount: "", rate_unit: "month" as const };
                      return (
                        <div key={h.id} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
                          <Checkbox
                            checked={row.checked}
                            onChange={(e) => setRow(h.id, { ...row, checked: e.target.checked })}
                            label={h.name}
                            description={`${h.type === "deduction" ? "Deduction" : "Earning"}${h.isFormula ? " · formula" : ""}`}
                          />
                          {row.checked && !h.isFormula && (
                            <FormRow>
                              <Input
                                aria-label={`${h.name} amount`}
                                inputMode="numeric"
                                prefix="Rp"
                  thousands={false}
                                value={row.amount}
                                onChange={(e) => setRow(h.id, { ...row, amount: money(e.target.value) })}
                                isFullWidth
                              />
                              <Select
                                aria-label={`${h.name} rate`}
                                value={row.rate_unit}
                                onChange={(e) => setRow(h.id, { ...row, rate_unit: e.target.value as CompRow["rate_unit"] })}
                                options={RATE_OPTIONS}
                                isFullWidth
                              />
                            </FormRow>
                          )}
                          {row.checked && h.isFormula && (
                            <Text as="span" size="body-small" style={muted}>
                              Auto — computed by formula at payroll run.
                            </Text>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setHireFor(null)}>
                Cancel
              </Button>
              <Button isLoading={pending} onClick={confirmHire}>
                Hire &amp; add to crew
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );

  return { requestMove, pending, dialogs };
}
