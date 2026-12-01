"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button, ButtonGroup, FormControl, Text, toast } from "@/pixel";
import { changeMyPassword } from "@/app/actions/crew-self";
import { PasswordField } from "@/components/crew/password-field";
import { CrewPage, CrewPageTitle, mutedText } from "@/components/crew/crew-ui";

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ pw?: string; confirm?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (pw.length < 6) next.pw = "Password must be at least 6 characters.";
    else if (pw !== confirm) next.confirm = "Passwords don't match.";
    setErrors(next);
    if (next.pw || next.confirm) return;
    start(async () => {
      const res = await changeMyPassword(pw);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Password changed");
      router.push("/me");
      router.refresh();
    });
  }

  return (
    <CrewPage>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
        <CrewPageTitle>{forced ? "Set a new password" : "Change password"}</CrewPageTitle>
        {forced && (
          <Text as="p" size="body" style={mutedText}>
            For security, please set your own password before continuing.
          </Text>
        )}
      </div>
      <form
        onSubmit={handleSubmit}
        noValidate
        style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}
      >
        {serverError && <Banner variant="danger">{serverError}</Banner>}
        <FormControl label="New password" htmlFor="pw" isRequired isInvalid={!!errors.pw} errorMessage={errors.pw}>
          <PasswordField
            id="pw"
            autoComplete="new-password"
            isFullWidth
            isInvalid={!!errors.pw}
            value={pw}
            onChange={(e) => {
              setPw(e.target.value);
              setErrors({});
            }}
            autoFocus
          />
        </FormControl>
        <FormControl
          label="Confirm password"
          htmlFor="confirm"
          isRequired
          isInvalid={!!errors.confirm}
          errorMessage={errors.confirm}
        >
          <PasswordField
            id="confirm"
            autoComplete="new-password"
            isFullWidth
            isInvalid={!!errors.confirm}
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setErrors((x) => ({ ...x, confirm: undefined }));
            }}
          />
        </FormControl>
        <ButtonGroup footer>
          {/* A forced change has nowhere to go back to: only the save. */}
          {!forced && (
            <Button variant="ghost" href="/me/profile">
              Cancel
            </Button>
          )}
          <Button type="submit" variant="primary" isLoading={pending}>
            Save password
          </Button>
        </ButtonGroup>
      </form>
    </CrewPage>
  );
}
