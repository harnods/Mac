"use client";

import { Suspense, useState, useTransition, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Banner, Button, ButtonGroup, FormControl, Input, Spinner, Text } from "@/pixel";
import { PasswordField } from "@/components/crew/password-field";
import { mcpAuthorize } from "./actions";

const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)", textAlign: "center" };

/** The centred sign-in card on a subtle ground. */
function Card({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        maxWidth: "var(--mp-sizes-sm)",
        padding: "var(--mp-spacing-10) var(--mp-spacing-8)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-6)",
        border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
        borderRadius: "var(--pxl-radius-md)",
        background: "var(--mp-colors-background-surface)",
      }}
    >
      {children}
    </div>
  );
}

function AuthorizeForm() {
  const params = useSearchParams();
  const redirectUri = params.get("redirect_uri") ?? "";
  const state = params.get("state") ?? "";
  const clientId = params.get("client_id") ?? "";

  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    form.set("redirect_uri", redirectUri);
    form.set("client_id", clientId);
    form.set("state", state);

    startTransition(async () => {
      const result = await mcpAuthorize(form);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.redirect_url) {
        window.location.href = result.redirect_url;
      }
    });
  }

  if (!redirectUri) {
    return (
      <Card>
        <Text as="h1" size="h1" weight="semiBold" style={{ textAlign: "center" }}>
          Machitori MCP
        </Text>
        <Banner variant="danger">Missing redirect_uri parameter.</Banner>
      </Card>
    );
  }

  return (
    <Card>
      <div>
        <Text as="h1" size="h1" weight="semiBold" style={{ textAlign: "center" }}>
          Machitori
        </Text>
        <Text as="p" size="body" style={muted}>
          Login untuk menghubungkan MCP
        </Text>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}
      >
        {error && <Banner variant="danger">{error}</Banner>}
        <FormControl label="Email" htmlFor="mcp-email" isRequired>
          <Input id="mcp-email" name="email" type="email" autoComplete="email" isFullWidth />
        </FormControl>
        <FormControl label="Password" htmlFor="mcp-password" isRequired>
          <PasswordField id="mcp-password" name="password" autoComplete="current-password" isFullWidth />
        </FormControl>
        <ButtonGroup footer>
          <Button type="submit" variant="primary" isLoading={isPending}>
            Login &amp; hubungkan
          </Button>
        </ButtonGroup>
      </form>

      <Text as="p" size="body-small" style={muted}>
        Hanya akun admin yang dapat menghubungkan MCP.
      </Text>
    </Card>
  );
}

export default function McpAuthorizePage() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--mp-spacing-4)",
        background: "var(--mp-colors-background-neutral-subtle)",
      }}
    >
      <Suspense
        fallback={
          <Card>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <Spinner label="Loading" />
            </div>
          </Card>
        }
      >
        <AuthorizeForm />
      </Suspense>
    </div>
  );
}
