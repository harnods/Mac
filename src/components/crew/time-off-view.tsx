"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DatePicker,
  FormControl,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  Text,
  Textarea,
  badgeColor,
  toast,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { cancelMyTimeOff, requestMyTimeOff, type MyTimeOff, type MyTimeOffPolicy } from "@/app/actions/crew-self";
import { formatDate } from "@/lib/format";
import { TIME_OFF_STATUS_LABEL, dayCount } from "@/lib/time-off";
import { CrewEmpty, CrewList, CrewListItem, mutedText } from "@/components/crew/crew-ui";

const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-2)" } as const;
const dates = (start: string, end: string, halfDay: boolean) =>
  halfDay ? `${formatDate(start)}, half day` : start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;

/** What a policy leaves the crew to take, in a few words. */
function leftLabel(p: MyTimeOffPolicy) {
  if (p.availableFrom) return `From ${formatDate(p.availableFrom)}`;
  if (p.remaining === null) return p.allowance;
  return `${dayCount(Math.max(0, p.remaining))} left`;
}

function RequestModal({ data, open, onClose }: { data: MyTimeOff; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [policyId, setPolicyId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [half, setHalf] = useState(false);
  const [errors, setErrors] = useState<{ policy?: string; start?: string; end?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Start from a blank form each time the modal opens.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPolicyId("");
      setStartDate("");
      setEndDate("");
      setReason("");
      setHalf(false);
      setErrors({});
      setServerError(null);
    }
  }

  const available = data.policies.filter((p) => !p.availableFrom);
  const policy = available.find((p) => p.id === policyId);
  // Half a day is only on offer where the policy allows it.
  const isHalf = half && !!policy?.allow_half_day;
  const policyHelp = policy
    ? [leftLabel(policy), policy.min_notice_days ? `ask at least ${dayCount(policy.min_notice_days)} ahead` : null].filter(Boolean).join(", ")
    : undefined;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!policyId) next.policy = "You must select time off";
    if (!startDate) next.start = "You must fill in start date";
    if (!isHalf) {
      if (!endDate) next.end = "You must fill in end date";
      else if (startDate && endDate < startDate) next.end = "End date can't be before start date";
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    start(async () => {
      const res = await requestMyTimeOff({
        policy_id: policyId,
        start_date: startDate,
        end_date: isHalf ? startDate : endDate,
        half_day: isHalf,
        reason,
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Time off requested");
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={onClose} size="sm" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          Request time off
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSubmit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl
                label="Time off"
                htmlFor="mto-policy"
                isRequired
                isInvalid={!!errors.policy}
                errorMessage={errors.policy}
                helpText={policyHelp}
              >
                <Select
                  id="mto-policy"
                  value={policyId}
                  isFullWidth
                  isInvalid={!!errors.policy}
                  placeholder="Select time off"
                  onChange={(e) => {
                    setPolicyId(e.target.value);
                    setErrors((p) => ({ ...p, policy: undefined }));
                  }}
                  options={available.map((p) => ({ value: p.id, label: p.name }))}
                />
              </FormControl>
              {/* One per row: two date fields side by side cut the date off on a phone. */}
                {policy?.allow_half_day && (
                  <FormControl label="Duration" htmlFor="mto-duration">
                    <Select
                      id="mto-duration"
                      value={half ? "half" : "full"}
                      isFullWidth
                      onChange={(e) => setHalf(e.target.value === "half")}
                      options={[
                        { value: "full", label: "Full day" },
                        { value: "half", label: "Half day" },
                      ]}
                    />
                  </FormControl>
                )}
                <FormControl label={isHalf ? "Date" : "Start date"} htmlFor="mto-start" isRequired isInvalid={!!errors.start} errorMessage={errors.start}>
                  <DatePicker
                    id="mto-start"
                    value={startDate}
                    min={data.today}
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
                  <FormControl label="End date" htmlFor="mto-end" isRequired isInvalid={!!errors.end} errorMessage={errors.end}>
                    <DatePicker
                      id="mto-end"
                      value={endDate}
                      min={startDate || data.today}
                      isInvalid={!!errors.end}
                      onChange={(v) => {
                        setEndDate(v);
                        setErrors((p) => ({ ...p, end: undefined }));
                      }}
                    />
                  </FormControl>
                )}
              <FormControl label="Reason" htmlFor="mto-reason">
                <Textarea id="mto-reason" rows={2} value={reason} isFullWidth onChange={(e) => setReason(e.target.value)} />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                Send request
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

/** The crew app's Time off page: what is left, the way to ask, and past requests. */
export function TimeOffView({ data }: { data: MyTimeOff }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [cancelling, setCancelling] = useState<string | null>(null);

  function cancel(id: string) {
    if (pending) return;
    setCancelling(id);
    start(async () => {
      const res = await cancelMyTimeOff(id);
      setCancelling(null);
      if (!res.ok) {
        // No field to show it next to: a system failure (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Request cancelled");
      router.refresh();
    });
  }

  return (
    <>
      <div>
        <Button leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
          Request time off
        </Button>
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
        <Text as="h2" size="h3" weight="semiBold">
          Balance
        </Text>
        <CrewList>
          {data.policies.map((p) => (
            <CrewListItem key={p.id}>
              <div style={row}>
                <Text as="p" size="body" weight="semiBold">
                  {p.name}
                </Text>
                <Text as="p" size="body" style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                  {leftLabel(p)}
                </Text>
              </div>
              <Text as="p" size="body" style={mutedText}>
                {[p.remaining === null ? null : p.allowance, p.carried ? `${dayCount(p.carried)} carried over` : null, p.used ? `${dayCount(p.used)} taken` : null, p.pending ? `${dayCount(p.pending)} pending` : null]
                  .filter(Boolean)
                  .join(" · ") || (p.remaining === null ? "Needs approval each time" : "")}
              </Text>
            </CrewListItem>
          ))}
        </CrewList>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
        <Text as="h2" size="h3" weight="semiBold">
          Requests
        </Text>
        {data.requests.length === 0 ? (
          <CrewEmpty title="No time off" description="Your time off requests will appear here." />
        ) : (
          <CrewList>
            {data.requests.map((r) => (
              <CrewListItem key={r.id}>
                <div style={row}>
                  <Text as="p" size="body" weight="semiBold">
                    {r.policy_name}
                  </Text>
                  <Badge color={badgeColor(r.status)}>{TIME_OFF_STATUS_LABEL[r.status]}</Badge>
                </div>
                <Text as="p" size="body" style={{ ...mutedText, fontVariantNumeric: "tabular-nums" }}>
                  {dates(r.start_date, r.end_date, r.half_day)} · {dayCount(r.days)}
                </Text>
                {r.reason && (
                  <Text as="p" size="body" style={mutedText}>
                    {r.reason}
                  </Text>
                )}
                {r.status === "pending" && (
                  <div style={{ paddingTop: "var(--mp-spacing-1)" }}>
                    <Button variant="secondary" isLoading={cancelling === r.id} onClick={() => cancel(r.id)}>
                      Cancel request
                    </Button>
                  </div>
                )}
              </CrewListItem>
            ))}
          </CrewList>
        )}
      </section>

      <RequestModal data={data} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
