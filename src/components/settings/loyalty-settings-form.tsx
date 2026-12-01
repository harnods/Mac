"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormSection,
  Input,
  Text,
  toast,
} from "@/pixel";
import { formatRp } from "@/lib/format";
import { updateLoyaltySettings } from "@/app/actions/loyalty";

const MIN_RP = 100;
const EXAMPLE_TOTAL = 50000;

export function LoyaltySettingsForm({ rpPerPoint }: { rpPerPoint: number }) {
  const [saved, setSaved] = useState(String(rpPerPoint));
  const [value, setValue] = useState(String(rpPerPoint));
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();

  const parsed = parseInt(value, 10);
  const valid = !isNaN(parsed) && parsed >= MIN_RP;
  const examplePoints = valid ? Math.floor(EXAMPLE_TOTAL / parsed) : 0;

  function cancel() {
    setValue(saved);
    setError(null);
    setServerError(null);
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) {
      setError(value.trim() ? "Minimal Rp 100 per point" : "You must fill in rupiah per point");
      return;
    }
    startSave(async () => {
      const res = await updateLoyaltySettings(parsed);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      setServerError(null);
      setSaved(String(parsed));
      toast.success("Changes saved");
    });
  }

  return (
    <FormLayout onSubmit={save}>
      {serverError && <Banner variant="danger">{serverError}</Banner>}
      <FormSection title="Points conversion">
        <FormControl
          label="Rupiah per 1 point"
          htmlFor="rpp"
          isRequired
          isInvalid={!!error}
          errorMessage={error}
          helpText="Minimal Rp 100. Contoh: isi 1000 berarti setiap Rp 1.000 = 1 point."
        >
          <Input
            id="rpp"
            inputMode="numeric"
            prefix="Rp"
            hasAddonBackground
            isFullWidth
            isInvalid={!!error}
            value={value}
            onChange={(e) => {
              setValue(e.target.value.replace(/\D/g, ""));
              setError(null);
            }}
          />
        </FormControl>
        {valid && (
          <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
            Transaksi {formatRp(EXAMPLE_TOTAL)} → pelanggan dapat {examplePoints} points
          </Text>
        )}
      </FormSection>
      <FormActions>
        <Button type="button" variant="ghost" onClick={cancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={saving}>
          Save changes
        </Button>
      </FormActions>
    </FormLayout>
  );
}
