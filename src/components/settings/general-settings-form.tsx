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
  Textarea,
  toast,
} from "@/pixel";
import { ItemPhotoField } from "@/components/inventory/item-photo-field";
import {
  updateBusinessSettings,
  type BusinessSettings,
  type BusinessSettingsField,
} from "@/app/actions/business-settings";

type FieldErrors = Partial<Record<BusinessSettingsField, string>>;

export function GeneralSettingsForm({ settings }: { settings: BusinessSettings }) {
  const [saved, setSaved] = useState(settings);
  const [form, setForm] = useState(settings);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, startSave] = useTransition();

  function set(field: BusinessSettingsField, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  function cancel() {
    setForm(saved);
    setErrors({});
    setServerError(null);
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (uploading) return;
    if (!form.name.trim()) {
      setErrors({ name: "You must fill in business name" });
      return;
    }
    startSave(async () => {
      const res = await updateBusinessSettings(form);
      if (!res.ok) {
        if (res.fieldErrors && Object.keys(res.fieldErrors).length) {
          setErrors(res.fieldErrors);
          setServerError(null);
        } else {
          setServerError(res.error);
        }
        return;
      }
      const clean: BusinessSettings = {
        ...form,
        name: form.name.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        website: form.website.trim(),
      };
      setServerError(null);
      setErrors({});
      setSaved(clean);
      setForm(clean);
      toast.success("Changes saved");
    });
  }

  return (
    <FormLayout onSubmit={save}>
      {serverError && <Banner variant="danger">{serverError}</Banner>}
      <FormSection title="Business profile">
        <FormControl
          label="Business name"
          htmlFor="business-name"
          isRequired
          maxLength={60}
          valueLength={form.name.length}
          isInvalid={!!errors.name}
          errorMessage={errors.name}
        >
          <Input
            id="business-name"
            value={form.name}
            maxLength={60}
            isFullWidth
            isInvalid={!!errors.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </FormControl>
        <FormControl
          label="Address"
          htmlFor="business-address"
          maxLength={250}
          valueLength={form.address.length}
          isInvalid={!!errors.address}
          errorMessage={errors.address}
        >
          <Textarea
            id="business-address"
            value={form.address}
            maxLength={250}
            rows={3}
            isFullWidth
            isInvalid={!!errors.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </FormControl>
        <FormControl
          label="Phone number"
          htmlFor="business-phone"
          isInvalid={!!errors.phone}
          errorMessage={errors.phone}
        >
          <Input
            id="business-phone"
            type="tel"
            inputMode="tel"
            value={form.phone}
            maxLength={20}
            isFullWidth
            isInvalid={!!errors.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </FormControl>
        <FormControl
          label="Email"
          htmlFor="business-email"
          isInvalid={!!errors.email}
          errorMessage={errors.email}
        >
          <Input
            id="business-email"
            type="email"
            value={form.email}
            maxLength={120}
            isFullWidth
            isInvalid={!!errors.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </FormControl>
        <FormControl
          label="Website"
          htmlFor="business-website"
          isInvalid={!!errors.website}
          errorMessage={errors.website}
        >
          <Input
            id="business-website"
            inputMode="url"
            value={form.website}
            maxLength={120}
            isFullWidth
            isInvalid={!!errors.website}
            onChange={(e) => set("website", e.target.value)}
          />
        </FormControl>
        <ItemPhotoField
          plain
          label="Logo"
          previewFit="contain"
          accept="image/png,image/svg+xml"
          helpText="PNG or SVG, up to 5MB."
          imageUrl={form.logoUrl}
          onChange={(url) => setForm((f) => ({ ...f, logoUrl: url }))}
          folder="business"
          onUploadingChange={setUploading}
        />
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
