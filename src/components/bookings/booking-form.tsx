"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  DatePicker,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Input,
  SegmentedControl,
  Textarea,
  toast,
} from "@/pixel";
import { BOOKING_KINDS, type BookingKind } from "@/lib/bookings";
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
  const set = (k: keyof BookingFormValues, value: string) => {
    setV((x) => ({ ...x, [k]: value }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const input: BookingInput = { ...v, pax: Number(v.pax) };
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
        <FormControl label="Type" helpText={BOOKING_KINDS.find((k) => k.value === v.kind)?.help}>
          <SegmentedControl
            name="booking-kind"
            ariaLabel="Type"
            value={v.kind}
            onChange={(k) => set("kind", k)}
            options={BOOKING_KINDS.map((k) => ({ value: k.value, label: k.label }))}
          />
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
            <Input
              id="booking-start"
              type="time"
              isFullWidth
              value={v.start_time}
              onChange={(e) => {
                const start = e.target.value;
                // Keep the length: moving the start moves the end, two hours by default.
                setV((x) => ({ ...x, start_time: start, end_time: !x.end_time || x.end_time <= start ? plusTwoHours(start) : x.end_time }));
              }}
            />
          </FormControl>
          <FormControl label="To" htmlFor="booking-end" isRequired isInvalid={!!errors.end_time} errorMessage={errors.end_time}>
            <Input id="booking-end" type="time" isFullWidth isInvalid={!!errors.end_time} value={v.end_time} onChange={(e) => set("end_time", e.target.value)} />
          </FormControl>
        </FormRow>
        {clashes.length > 0 && (
          <Banner variant="warning" title="This booking clashes">
            {clashes.join(" ")}
          </Banner>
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
