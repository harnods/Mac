"use client";

import { useState, useTransition } from "react";
import { Banner, Button, FormActions, FormControl, FormLayout, FormRow, FormSection, Input, Text, toast } from "@/pixel";
import { setBookingSettings, type BookingSettings } from "@/app/actions/bookings";

/** Booking settings: the guests reservations may seat at once, and the account guests transfer a down payment to. */
export function BookingSettingsForm({ initial }: { initial: BookingSettings }) {
  const [v, setV] = useState({ capacity: initial.capacity == null ? "" : String(initial.capacity), bankName: initial.bankName, bankAccount: initial.bankAccount, bankHolder: initial.bankHolder });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const set = (k: keyof typeof v, value: string) => {
    setV((x) => ({ ...x, [k]: value }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };
  return (
    <FormLayout
      onSubmit={(e) => {
        e.preventDefault();
        setServerError(null);
        start(async () => {
          const r = await setBookingSettings(v);
          if (!r.ok) {
            setServerError(r.error);
            setErrors(r.fieldErrors ?? {});
          } else toast.success("Booking settings saved");
        });
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}
      <FormSection title="Capacity">
        <FormControl
          label="Guests at once"
          htmlFor="booking-capacity"
          isInvalid={!!errors.capacity}
          errorMessage={errors.capacity}
          helpText="Reservations that together seat more than this at the same time get a clash warning. Leave empty for no limit. A private event always clashes with anything at its hours."
        >
          <Input id="booking-capacity" inputMode="numeric" isInvalid={!!errors.capacity} value={v.capacity} onChange={(e) => set("capacity", e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 200 }} />
        </FormControl>
      </FormSection>
      <FormSection title="Down payment transfers">
        <Text style={{ color: "var(--mp-colors-text-secondary)" }}>Shown on the link of a booking that asks for a down payment.</Text>
        <FormRow>
          <FormControl label="Bank" htmlFor="booking-bank-name">
            <Input id="booking-bank-name" isFullWidth value={v.bankName} maxLength={120} onChange={(e) => set("bankName", e.target.value)} />
          </FormControl>
          <FormControl label="Account number" htmlFor="booking-bank-account">
            <Input id="booking-bank-account" isFullWidth inputMode="numeric" value={v.bankAccount} maxLength={120} onChange={(e) => set("bankAccount", e.target.value)} />
          </FormControl>
        </FormRow>
        <FormControl label="Account holder" htmlFor="booking-bank-holder">
          <Input id="booking-bank-holder" isFullWidth value={v.bankHolder} maxLength={120} onChange={(e) => set("bankHolder", e.target.value)} />
        </FormControl>
      </FormSection>
      <FormActions>
        <Button type="submit" isLoading={saving}>
          Save
        </Button>
      </FormActions>
    </FormLayout>
  );
}
