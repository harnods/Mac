"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  Text,
  Tooltip,
  badgeColor,
  toast,
} from "@/pixel";
import { Check, Copy } from "@/pixel/icons";
import { grantEmployeeAccess, revokeEmployeeAccess } from "@/app/actions/employees";

type Props = {
  employeeId: string;
  employeeEmail: string | null;
  userId: string | null;
  userEmail: string | null;
  userRole: string | null;
};

const ROLE_OPTIONS = [
  { value: "crew", label: "Crew" },
  { value: "admin", label: "Super admin" },
];

const secondary = { color: "var(--mp-colors-text-secondary)" };

/** A credential line: label, the value, and a copy icon button. */
function CopyRow({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
      <Text as="span" size="body-small" style={secondary}>
        {label}
      </Text>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
        <Text as="span" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
          {value}
        </Text>
        <Tooltip content={copied ? "Copied" : `Copy ${label.toLowerCase()}`}>
          <Button variant="ghost" iconOnly aria-label={`Copy ${label.toLowerCase()}`} onClick={onCopy}>
            <Icon size="sm">{copied ? <Check /> : <Copy />}</Icon>
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}

/** System access for a crew: grant a login (credentials shown once) or revoke it. */
export function AccessSection({ employeeId, employeeEmail, userId, userEmail, userRole }: Props) {
  const router = useRouter();

  // Grant dialog state
  const [grantOpen, setGrantOpen] = useState(false);
  const [email, setEmail] = useState(employeeEmail ?? "");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [role, setRole] = useState<"crew" | "admin">("crew");
  const [grantError, setGrantError] = useState<string | null>(null);
  const [granting, startGrant] = useTransition();

  // Credentials dialog (shown after successful grant)
  const [credsOpen, setCredsOpen] = useState(false);
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState<"email" | "password" | null>(null);

  // Revoke state
  const [revoking, startRevoke] = useTransition();
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  function handleCopy(type: "email" | "password", value: string) {
    navigator.clipboard.writeText(value);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }

  function openGrant() {
    setEmail(employeeEmail ?? "");
    setEmailError(null);
    setGrantError(null);
    setGrantOpen(true);
  }

  function handleGrant(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setEmailError("You must fill in login email");
      return;
    }
    startGrant(async () => {
      const res = await grantEmployeeAccess(employeeId, { email, role });
      if (!res.ok) {
        setGrantError(res.error);
        return;
      }
      setGrantOpen(false);
      setCreds({ email: res.email, password: res.password });
      setCredsOpen(true);
      router.refresh();
    });
  }

  function handleRevoke() {
    startRevoke(async () => {
      const res = await revokeEmployeeAccess(employeeId);
      if (!res.ok) {
        setRevokeError(res.error);
        return;
      }
      toast.success("Access revoked");
      setRevokeConfirmOpen(false);
      router.refresh();
    });
  }

  const hasAccess = !!userId;

  return (
    <>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--mp-spacing-4)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
            <Badge color={badgeColor(hasAccess ? "active" : "inactive")}>
              {hasAccess ? "Has system access" : "No system access"}
            </Badge>
          </span>
          {hasAccess && userEmail && (
            <Text as="span" size="body-small" style={secondary}>
              {userEmail} · {userRole ? userRole.charAt(0).toUpperCase() + userRole.slice(1) : ""}
            </Text>
          )}
        </div>
        {!hasAccess ? (
          <Button variant="secondary" onClick={openGrant}>
            Grant access
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              setRevokeError(null);
              setRevokeConfirmOpen(true);
            }}
          >
            Revoke access
          </Button>
        )}
      </div>

      {/* Grant access */}
      <Modal isOpen={grantOpen} onClose={() => setGrantOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Grant system access
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={handleGrant} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {grantError && <Banner variant="danger">{grantError}</Banner>}
                <Text>A login account will be created. The password is shown once — share it with the employee.</Text>
                <FormControl
                  label="Login email"
                  htmlFor="access-email"
                  isRequired
                  isInvalid={!!emailError}
                  errorMessage={emailError}
                >
                  <Input
                    id="access-email"
                    type="email"
                    value={email}
                    isFullWidth
                    isInvalid={!!emailError}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setEmailError(null);
                    }}
                  />
                </FormControl>
                <FormControl label="Role" htmlFor="access-role">
                  <Select
                    id="access-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as "crew" | "admin")}
                    options={ROLE_OPTIONS}
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={() => setGrantOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={granting}>
                  Grant access
                </Button>
              </ButtonGroup>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* Credentials, shown once after a grant */}
      <Modal isOpen={credsOpen} onClose={() => setCredsOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Access granted
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              <Text>Copy these credentials and share them with the employee. The password won&apos;t be shown again.</Text>
              {creds && (
                <>
                  <CopyRow
                    label="Email"
                    value={creds.email}
                    copied={copied === "email"}
                    onCopy={() => handleCopy("email", creds.email)}
                  />
                  <CopyRow
                    label="Password"
                    value={creds.password}
                    copied={copied === "password"}
                    onCopy={() => handleCopy("password", creds.password)}
                  />
                </>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button onClick={() => setCredsOpen(false)}>Done</Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Revoke confirmation (rule/btn-danger-confirm) */}
      <Modal
        isOpen={revokeConfirmOpen}
        onClose={() => setRevokeConfirmOpen(false)}
        size="md"
        isCloseOnEsc={false}
        isCloseOnOverlayClick={false}
      >
        <ModalContent>
          <ModalHeader>
            Revoke access?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {revokeError && <Banner variant="danger">{revokeError}</Banner>}
              <Text>
                This will delete the login account for {userEmail}. The employee will no longer be able to sign in.
              </Text>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setRevokeConfirmOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleRevoke} isLoading={revoking}>
                Revoke access
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
