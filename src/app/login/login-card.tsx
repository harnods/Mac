"use client";

import { signInAccess, signInBlockedReason, signInErrorMessage } from "@/app/actions/session";
import { useState, Suspense, type CSSProperties, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Banner, Button, ButtonGroup, FormControl, Input, Text, TextLink } from "@/pixel";
import { crewAppUrl } from "@/lib/hosts";
import { PasswordField } from "@/components/crew/password-field";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@machimoto.local", password: "admin-mac-2026" },
  { label: "Staff", email: "staff@machimoto.local", password: "mac-staff-2025" },
  { label: "Ian", email: "ian@machimoto.local", password: "ian-2026" },
];

const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const surface: CSSProperties = {
  border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
  borderRadius: "var(--pxl-radius-md)",
  background: "var(--mp-colors-background-surface)",
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/inventory";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const fieldErrors: typeof errors = {};
    if (!email.trim()) fieldErrors.email = "You must fill in email";
    if (!password) fieldErrors.password = "You must fill in password";
    setErrors(fieldErrors);
    if (fieldErrors.email || fieldErrors.password) return;

    setLoading(true);
    setServerError(null);
    const supabase = createClient();
    let dest = next;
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
      // Route by app access: back office comes from the role, the crew app
      // from being crew (lib/auth). Back office wins when both apply.
      if (signIn.user?.id) {
        const access = await signInAccess();
        if (access.backoffice) {
          dest = access.mustChangePassword ? "/me/change-password" : next;
        } else if (access.crew) {
          // Crew-only belong on the crew app's own host, where there is one.
          const crewUrl = crewAppUrl(window.location.hostname.toLowerCase());
          if (crewUrl.startsWith("http")) {
            window.location.href = crewUrl;
            return;
          }
          dest = access.mustChangePassword ? "/me/change-password" : "/me";
        }
        // No access granted → fall through to `next`; the layout shows the
        // no-access screen.
      }
    } catch {
      setServerError("Could not reach Supabase. Check that local Supabase is running.");
      return;
    } finally {
      setLoading(false);
    }

    router.replace(dest);
    router.refresh();
  }

  function fillDemoAccount(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setErrors({});
  }

  return (
    <>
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

      {process.env.NODE_ENV !== "production" && (
        <div
          style={{
            ...surface,
            background: "var(--mp-colors-background-neutral-subtle)",
            padding: "var(--mp-spacing-3)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--mp-spacing-2)",
          }}
        >
          <Text as="p" size="body-small" weight="semiBold" style={muted}>
            Demo accounts
          </Text>
          {DEMO_ACCOUNTS.map((account) => (
            <div
              key={account.email}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "var(--mp-spacing-2)",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <Text as="p" size="body-small" weight="semiBold">
                  {account.label}
                </Text>
                <Text as="p" size="body-small" style={{ userSelect: "all" }}>
                  {account.email}
                </Text>
                <Text as="p" size="body-small" style={{ ...muted, userSelect: "all" }}>
                  {account.password}
                </Text>
              </div>
              <Button type="button" variant="secondary" onClick={() => fillDemoAccount(account)}>
                Use
              </Button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * The sign-in page. The logo uploaded in General settings sits above the card;
 * without one the card keeps its "Mac" title.
 */
export function LoginCard({
  logoUrl,
  businessName,
  canSignUp = false,
}: {
  logoUrl: string | null;
  businessName: string;
  /** Show the link to the public sign-up page (deployments with sign-up on). */
  canSignUp?: boolean;
}) {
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
        // The same grey as the navigation inside the back office.
        background: "var(--mp-colors-background-surface)",
      }}
    >
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={businessName || "Logo"}
          style={{ display: "block", height: "var(--mp-sizes-12)", maxWidth: "100%", objectFit: "contain" }}
        />
      )}
      <div
        style={{
          ...surface,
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
            {logoUrl ? "Welcome back" : "Mac"}
          </Text>
          {!logoUrl && (
            <Text as="p" size="body" style={muted}>
              Welcome back
            </Text>
          )}
        </div>
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
        {canSignUp && (
          <Text as="p" size="body" style={muted}>
            New here? <TextLink href="/signup">Create an account</TextLink>
          </Text>
        )}
      </div>
    </div>
  );
}
