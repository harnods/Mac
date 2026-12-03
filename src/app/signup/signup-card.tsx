"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { signUp, type SignUpField } from "@/app/actions/signup";
import { Banner, Button, ButtonGroup, FormControl, Input, Text, TextLink } from "@/pixel";
import { PasswordField } from "@/components/crew/password-field";

const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const EMPTY: Record<SignUpField, string> = { businessName: "", name: "", email: "", password: "" };

export function SignUpCard() {
  const router = useRouter();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<SignUpField, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (field: SignUpField, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Partial<Record<SignUpField, string>> = {};
    if (!values.businessName.trim()) next.businessName = "You must fill in business name";
    if (!values.name.trim()) next.name = "You must fill in your name";
    if (!values.email.trim()) next.email = "You must fill in email";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = "Enter a valid email";
    if (!values.password) next.password = "You must fill in password";
    else if (values.password.length < 8) next.password = "Use at least 8 characters";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    setServerError(null);
    try {
      const res = await signUp(values);
      if (!res.ok) {
        if (res.field) setErrors({ [res.field]: res.error });
        else setServerError(res.error);
        return;
      }
      const { error } = await createClient().auth.signInWithPassword({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      if (error) {
        // The account exists; signing in is all that is left.
        router.replace("/login");
        return;
      }
      router.replace("/inventory/products");
      router.refresh();
    } catch {
      setServerError("Could not create your account. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const id = (f: SignUpField) => `signup-${f}`;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "var(--mp-spacing-6)",
        padding: "var(--mp-spacing-4)",
        background: "var(--mp-colors-background-surface)",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/superp-logo.svg"
        alt="Superp"
        style={{ display: "block", height: "var(--mp-sizes-9)", maxWidth: "100%", objectFit: "contain" }}
      />
      <div
        style={{
          border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
          borderRadius: "var(--pxl-radius-md)",
          background: "var(--mp-colors-background-stage)",
          width: "100%",
          maxWidth: "var(--mp-sizes-sm)",
          padding: "var(--mp-spacing-6)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--mp-spacing-5)",
        }}
      >
        <div>
          <Text as="h1" size="h1" weight="semiBold">
            Create your account
          </Text>
          <Text as="p" size="body" style={muted}>
            Set up your cafe in a minute
          </Text>
        </div>
        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
          {serverError && <Banner variant="danger">{serverError}</Banner>}
          <FormControl label="Business name" htmlFor={id("businessName")} isRequired isInvalid={!!errors.businessName} errorMessage={errors.businessName}>
            <Input
              id={id("businessName")}
              autoComplete="organization"
              isFullWidth
              isInvalid={!!errors.businessName}
              value={values.businessName}
              onChange={(e) => set("businessName", e.target.value)}
            />
          </FormControl>
          <FormControl label="Your name" htmlFor={id("name")} isRequired isInvalid={!!errors.name} errorMessage={errors.name}>
            <Input
              id={id("name")}
              autoComplete="name"
              isFullWidth
              isInvalid={!!errors.name}
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </FormControl>
          <FormControl label="Email" htmlFor={id("email")} isRequired isInvalid={!!errors.email} errorMessage={errors.email}>
            <Input
              id={id("email")}
              type="email"
              autoComplete="email"
              isFullWidth
              isInvalid={!!errors.email}
              value={values.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </FormControl>
          <FormControl
            label="Password"
            htmlFor={id("password")}
            isRequired
            isInvalid={!!errors.password}
            errorMessage={errors.password}
            helpText="At least 8 characters"
          >
            <PasswordField
              id={id("password")}
              autoComplete="new-password"
              isFullWidth
              isInvalid={!!errors.password}
              value={values.password}
              onChange={(e) => set("password", e.target.value)}
            />
          </FormControl>
          <ButtonGroup footer>
            <Button type="submit" variant="primary" isLoading={loading}>
              Create account
            </Button>
          </ButtonGroup>
        </form>
        <Text as="p" size="body" style={muted}>
          Already have an account? <TextLink href="/login">Sign in</TextLink>
        </Text>
      </div>
    </div>
  );
}
