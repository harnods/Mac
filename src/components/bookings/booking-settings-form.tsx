"use client";

import { useState, useTransition } from "react";
import { Button, FormActions, FormControl, FormLayout, FormSection, Input, toast } from "@/pixel";
import { setBookingCapacity } from "@/app/actions/bookings";

/** Booking settings: the guests reservations may seat at once (the clash warning's limit). */
export function BookingSettingsForm({ capacity }: { capacity: number | null }) {
  const [value, setValue] = useState(capacity == null ? "" : String(capacity));
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  return (
    <FormLayout
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await setBookingCapacity(value);
          if (!r.ok) setError(r.error);
          else toast.success("Booking settings saved");
        });
      }}
    >
      <FormSection title="Capacity">
        <FormControl
          label="Guests at once"
          htmlFor="booking-capacity"
          isInvalid={!!error}
          errorMessage={error}
          helpText="Reservations that together seat more than this at the same time get a clash warning. Leave empty for no limit. A private event always clashes with anything at its hours."
        >
          <Input id="booking-capacity" inputMode="numeric" isInvalid={!!error} value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 200 }} />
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
