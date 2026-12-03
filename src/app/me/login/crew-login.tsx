"use client";

import { signInBlockedReason, signInErrorMessage } from "@/app/actions/session";
import { useState, Suspense, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Banner, Button, ButtonGroup, FormControl, Input, Text } from "@/pixel";
import { PasswordField } from "@/components/crew/password-field";

function CrewLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextParam = params.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!email.trim()) next.email = "You must fill in email";
    if (!password) next.password = "You must fill in password";
    setErrors(next);
    if (next.email || next.password) return;

    setLoading(true);
    setServerError(null);
    const supabase = createClient();
    let dest = nextParam && nextParam.startsWith("/me") ? nextParam : "/me";
    try {
      const { data: signIn, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setServerError(await signInErrorMessage(error.message));
        return;
      }
      // A crew who has left is no longer a user: sign straight back out.
      const blocked = await signInBlockedReason();
      if (blocked) {
        await supabase.auth.signOut();
        setServerError(blocked);
        return;
      }
      const uid = signIn.user?.id;
      if (uid) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("must_change_password")
          .eq("id", uid)
          .maybeSingle();
        if (prof?.must_change_password) dest = "/me/change-password";
      }
    } catch {
      setServerError("Couldn't sign in. Please try again.");
      return;
    } finally {
      setLoading(false);
    }
    router.replace(dest);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}
      <FormControl label="Email" htmlFor="email" isRequired isInvalid={!!errors.email} errorMessage={errors.email}>
        <Input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          isFullWidth
          isInvalid={!!errors.email}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErrors((x) => ({ ...x, email: undefined }));
          }}
        />
      </FormControl>
      <FormControl
        label="Password"
        htmlFor="password"
        isRequired
        isInvalid={!!errors.password}
        errorMessage={errors.password}
      >
        <PasswordField
          id="password"
          autoComplete="current-password"
          isFullWidth
          isInvalid={!!errors.password}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((x) => ({ ...x, password: undefined }));
          }}
        />
      </FormControl>
      <ButtonGroup footer>
        <Button type="submit" variant="primary" isLoading={loading}>
          Sign in
        </Button>
      </ButtonGroup>
    </form>
  );
}

/**
 * The crew sign-in page. Shows the business's logo or name when the deployment
 * has a single tenant; on a shared sign-in page (no tenant yet) the Superp logo.
 */
export function CrewLogin({ logoUrl, businessName }: { logoUrl: string | null; businessName: string }) {
  return (
    <div style={{ minHeight: "100dvh", background: "var(--mp-colors-background-neutral-subtle)" }}>
      <div
        style={{
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "var(--mp-spacing-8)",
          minHeight: "100dvh",
          width: "100%",
          maxWidth: "calc(var(--mp-sizes-sm) + var(--mp-spacing-16))",
          padding: "0 var(--mp-spacing-6)",
        }}
      >
        <div>
          {logoUrl || !businessName ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl || "/superp-logo.svg"}
              alt={logoUrl ? businessName || "Logo" : "Superp"}
              style={{
                display: "block",
                height: "var(--mp-sizes-9)",
                maxWidth: "100%",
                objectFit: "contain",
                marginBottom: "var(--mp-spacing-4)",
              }}
            />
          ) : (
            <Text as="h1" size="h1" weight="semiBold">
              {businessName}
            </Text>
          )}
          <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
            Sign in to clock in and view your payslip.
          </Text>
        </div>
        <Suspense fallback={null}>
          <CrewLoginForm />
        </Suspense>
      </div>
    </div>
  );
}
