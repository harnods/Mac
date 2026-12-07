"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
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
  Textarea,
  TimePicker,
  toast,
} from "@/pixel";
import { BOOKING_KINDS, DP_MODES, PAY_MODES, type BookingKind, type DpMode, type PayMode } from "@/lib/bookings";
import { checkBookingClashes, saveBooking, type BookingInput } from "@/app/actions/bookings";

export type BookingFormValues = {
  kind: BookingKind;
  title: string;
  customer_name: string;
  customer_phone: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: string;
  notes: string;
  pay_mode: PayMode;
  budget_per_guest: string;
  budget_hard_limit: boolean;
  dp_mode: DpMode;
  dp_value: string;
  dp_due_date: string;
};

/** Two hours after a time ("12:00" → "14:00"), capped at 23:59. */
function plusTwoHours(t: string) {
  const [h, m] = t.split(":").map(Number);
  const end = Math.min(h * 60 + m + 120, 23 * 60 + 59);
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

/**
 * New or edit booking: a title, who (name, WhatsApp), when (date, from–to), how many,
 * and what kind (a reservation shares the place; a private event takes it).
 * Clashes with other bookings show as a warning while it's filled in; saving
 * is still allowed (the admin knows best).
 */
export function BookingForm({ id, initial }: { id?: string; initial: BookingFormValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [clashes, setClashes] = useState<string[]>([]);
  const [saving, start] = useTransition();
  const set = <K extends keyof BookingFormValues>(k: K, value: BookingFormValues[K]) => {
    setV((x) => ({ ...x, [k]: value }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const input: BookingInput = {
    ...v,
    pax: Number(v.pax),
    budget_per_guest: v.budget_per_guest === "" ? null : Number(v.budget_per_guest),
    dp_value: v.dp_value === "" ? null : Number(v.dp_value),
  };
  const clashKey = [v.kind, v.booking_date, v.start_time, v.end_time, v.pax].join("|");
  useEffect(() => {
    const t = setTimeout(() => {
      void checkBookingClashes({ ...input, id }).then(setClashes);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clashKey]);

  function submit() {
    setServerError(null);
    start(async () => {
      const r = await saveBooking(id ?? null, input);
      if (!r.ok) {
        setServerError(r.error);
        setErrors(r.fieldErrors ?? {});
        return;
      }
      toast.success(id ? "Booking saved" : "Booking created");
      router.push(`/bookings/${r.id}`);
      router.refresh();
    });
  }

  return (
    <FormLayout
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Booking">
        <FormControl label="Title" htmlFor="booking-title" isRequired isInvalid={!!errors.title} errorMessage={errors.title}>
          <Input id="booking-title" isFullWidth isInvalid={!!errors.title} value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={120} />
        </FormControl>
        <FormControl label="Type" isRequired>
          <div role="radiogroup" aria-label="Type" style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            {BOOKING_KINDS.map((k) => (
              <Radio key={k.value} name="booking-kind" checked={v.kind === k.value} onChange={() => set("kind", k.value)} label={k.label} description={k.help} />
            ))}
          </div>
        </FormControl>
        <FormRow>
          <FormControl label="Date" htmlFor="booking-date" isRequired isInvalid={!!errors.booking_date} errorMessage={errors.booking_date}>
            <DatePicker id="booking-date" value={v.booking_date} onChange={(d) => set("booking_date", d)} />
          </FormControl>
          <FormControl label="Guests" htmlFor="booking-pax" isRequired isInvalid={!!errors.pax} errorMessage={errors.pax}>
            <Input id="booking-pax" inputMode="numeric" isFullWidth isInvalid={!!errors.pax} value={v.pax} onChange={(e) => set("pax", e.target.value.replace(/\D/g, ""))} />
          </FormControl>
        </FormRow>
        <FormRow>
          <FormControl label="From" htmlFor="booking-start" isRequired isInvalid={!!errors.start_time} errorMessage={errors.start_time}>
            <TimePicker
              id="booking-start"
              isInvalid={!!errors.start_time}
              value={v.start_time}
              onChange={(start) => {
                // Keep the length: moving the start moves the end, two hours by default.
                setV((x) => ({ ...x, start_time: start, end_time: !x.end_time || x.end_time <= start ? plusTwoHours(start) : x.end_time }));
                setErrors((e) => ({ ...e, start_time: "", end_time: "" }));
              }}
            />
          </FormControl>
          <FormControl label="To" htmlFor="booking-end" isRequired isInvalid={!!errors.end_time} errorMessage={errors.end_time}>
            <TimePicker id="booking-end" isInvalid={!!errors.end_time} value={v.end_time} onChange={(t) => set("end_time", t)} />
          </FormControl>
        </FormRow>
        {clashes.length > 0 && (
          <Banner variant="warning" title="This booking clashes">
            {clashes.join(" ")}
          </Banner>
        )}
      </FormSection>

      <FormSection title="Payment">
        <FormControl label="Who pays" isRequired>
          <div role="radiogroup" aria-label="Who pays" style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            {PAY_MODES.map((m) => (
              <Radio key={m.value} name="booking-pay" checked={v.pay_mode === m.value} onChange={() => set("pay_mode", m.value)} label={m.label} description={m.help} />
            ))}
          </div>
        </FormControl>
        {v.pay_mode === "budget" && (
          <>
            <FormRow>
              <FormControl
                label="Budget per guest"
                htmlFor="booking-budget"
                isRequired
                isInvalid={!!errors.budget_per_guest}
                errorMessage={errors.budget_per_guest}
                helpText="Service charge and tax included."
              >
                <Input
                  id="booking-budget"
                  prefix="Rp"
                  inputMode="numeric"
                  isFullWidth
                  isInvalid={!!errors.budget_per_guest}
                  value={v.budget_per_guest}
                  onChange={(e) => set("budget_per_guest", e.target.value.replace(/[^\d]/g, ""))}
                />
              </FormControl>
              <div />
            </FormRow>
            <Checkbox
              checked={!v.budget_hard_limit}
              onChange={(e) => set("budget_hard_limit", !e.target.checked)}
              label="Guests can order more and pay the difference"
              description="Off: a guest's order can't go over the budget."
            />
          </>
        )}
      </FormSection>

      <FormSection title="Down payment">
        <FormControl label="Down payment" isRequired>
          <div role="radiogroup" aria-label="Down payment" style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            {DP_MODES.map((m) => (
              <Radio key={m.value} name="booking-dp" checked={v.dp_mode === m.value} onChange={() => set("dp_mode", m.value)} label={m.label} description={m.help} />
            ))}
          </div>
        </FormControl>
        {v.dp_mode !== "none" && (
          <FormRow>
            <FormControl
              label={v.dp_mode === "percent" ? "Percent" : "Amount"}
              htmlFor="booking-dp-value"
              isRequired
              isInvalid={!!errors.dp_value}
              errorMessage={errors.dp_value}
            >
              {v.dp_mode === "percent" ? (
                <Input
                  id="booking-dp-value"
                  suffix="%"
                  inputMode="numeric"
                  isFullWidth
                  isInvalid={!!errors.dp_value}
                  value={v.dp_value}
                  onChange={(e) => set("dp_value", e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
                />
              ) : (
                <Input
                  id="booking-dp-value"
                  prefix="Rp"
                  inputMode="numeric"
                  isFullWidth
                  isInvalid={!!errors.dp_value}
                  value={v.dp_value}
                  onChange={(e) => set("dp_value", e.target.value.replace(/[^\d]/g, ""))}
                />
              )}
            </FormControl>
            <FormControl label="Pay by" htmlFor="booking-dp-due">
              <DatePicker id="booking-dp-due" value={v.dp_due_date} max={v.booking_date || undefined} onChange={(d) => set("dp_due_date", d)} />
            </FormControl>
          </FormRow>
        )}
      </FormSection>

      <FormSection title="Customer">
        <FormControl label="Name" htmlFor="booking-name" isRequired isInvalid={!!errors.customer_name} errorMessage={errors.customer_name}>
          <Input id="booking-name" isFullWidth isInvalid={!!errors.customer_name} value={v.customer_name} onChange={(e) => set("customer_name", e.target.value)} maxLength={120} />
        </FormControl>
        <FormControl label="WhatsApp" htmlFor="booking-phone" isInvalid={!!errors.customer_phone} errorMessage={errors.customer_phone}>
          <Input id="booking-phone" type="tel" inputMode="tel" isFullWidth value={v.customer_phone} onChange={(e) => set("customer_phone", e.target.value)} maxLength={40} />
        </FormControl>
        <FormControl label="Notes" htmlFor="booking-notes" maxLength={2000} valueLength={v.notes.length}>
          <Textarea id="booking-notes" rows={3} isFullWidth value={v.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} />
        </FormControl>
      </FormSection>

      <FormActions>
        <Button variant="ghost" href={id ? `/bookings/${id}` : "/bookings"}>
          Cancel
        </Button>
        <Button type="submit" isLoading={saving}>
          {id ? "Save" : "Create booking"}
        </Button>
      </FormActions>
    </FormLayout>
  );
}
