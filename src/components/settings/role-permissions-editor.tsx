"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  DeleteConfirmModal,
  DetailSection,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  Tag,
  Text,
  Toggle,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import type { RoleWithPermissions } from "@/app/actions/permissions";
import type { PERMISSION_MODULES, PERMISSION_LABELS, PermissionKey } from "@/lib/permissions";
import { isSuperRole, roleLabel } from "@/lib/permissions";
import {
  setRolePermissions,
  setRoleBackofficeAccess,
  createRole,
  deleteRole,
} from "@/app/actions/permissions";

type PermissionModules = typeof PERMISSION_MODULES;
type PermissionLabelsType = typeof PERMISSION_LABELS;

type User = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_owner: boolean;
};

type Props = {
  roles: RoleWithPermissions[];
  users: User[];
  permissionModules: PermissionModules;
  permissionLabels: PermissionLabelsType;
};

const ROLE_NAME_MAX = 40;

/** "New role" in the title bar: a one-field modal; the page reloads on save. */
export function NewRoleButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function close() {
    setName("");
    setError(null);
    setServerError(null);
    setOpen(false);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("You must fill in role name");
      return;
    }
    startTransition(async () => {
      const result = await createRole({ name: name.trim() });
      if (!result.ok) {
        setServerError(result.error);
        return;
      }
      // The editor keeps its own copy of the roles: reload to pick up the new one.
      window.location.reload();
    });
  }

  return (
    <>
      <Button leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New role
      </Button>
      <Modal isOpen={open} onClose={close} size="md">
        <ModalContent>
          <ModalHeader>
            New role
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={submit} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {serverError && <Banner variant="danger">{serverError}</Banner>}
                <FormControl
                  label="Role name"
                  htmlFor="new-role-name"
                  isRequired
                  maxLength={ROLE_NAME_MAX}
                  valueLength={name.length}
                  isInvalid={!!error}
                  errorMessage={error}
                >
                  <Input
                    id="new-role-name"
                    value={name}
                    maxLength={ROLE_NAME_MAX}
                    isInvalid={!!error}
                    isFullWidth
                    autoFocus
                    onChange={(e) => {
                      setName(e.target.value);
                      setError(null);
                    }}
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={isPending}>
                  Save
                </Button>
              </ButtonGroup>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </>
  );
}

/**
 * Pick a role, then tick its permissions. Each tick saves straight away
 * (optimistic, reverted with an inline error if the server refuses).
 */
export function RolePermissionsEditor({ roles: initialRoles, users: initialUsers, permissionModules, permissionLabels }: Props) {
  const [roles, setRoles] = useState<RoleWithPermissions[]>(initialRoles);
  const users = initialUsers;
  const [selectedRoleId, setSelectedRoleId] = useState<string>(initialRoles[0]?.id ?? "");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleWithPermissions | null>(null);

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const usersWithRole = (roleId: string) => {
    const role = roles.find((r) => r.id === roleId);
    if (!role) return 0;
    return users.filter((u) => u.role === role.name).length;
  };

  const selectedRoleLocked = isSuperRole(selectedRole?.name);

  function handlePermissionToggle(key: PermissionKey) {
    if (!selectedRole || selectedRoleLocked) return;
    const current = selectedRole.permission_keys;
    const next = current.includes(key)
      ? current.filter((k) => k !== key)
      : [...current, key];

    // Optimistic update
    setRoles((prev) =>
      prev.map((r) => r.id === selectedRoleId ? { ...r, permission_keys: next } : r)
    );

    startTransition(async () => {
      const result = await setRolePermissions(selectedRoleId, next);
      if (!result.ok) {
        setError(result.error);
        // Revert on error
        setRoles((prev) =>
          prev.map((r) => r.id === selectedRoleId ? { ...r, permission_keys: current } : r)
        );
      }
    });
  }

  function handleBackofficeToggle(allowed: boolean) {
    if (!selectedRole || selectedRoleLocked) return;
    const id = selectedRole.id;
    setRoles((prev) => prev.map((r) => (r.id === id ? { ...r, access_backoffice: allowed } : r)));
    startTransition(async () => {
      const result = await setRoleBackofficeAccess(id, allowed);
      if (!result.ok) {
        setError(result.error);
        setRoles((prev) => prev.map((r) => (r.id === id ? { ...r, access_backoffice: !allowed } : r)));
      }
    });
  }

  function handleDeleteRole() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    startTransition(async () => {
      const result = await deleteRole(id);
      if (!result.ok) {
        setError(result.error);
        setDeleteTarget(null);
        return;
      }
      setRoles((prev) => prev.filter((r) => r.id !== id));
      if (selectedRoleId === id) {
        setSelectedRoleId(roles.find((r) => r.id !== id)?.id ?? "");
      }
      setDeleteTarget(null);
    });
  }

  const roleOptions = roles.map((role) => {
    const n = usersWithRole(role.id);
    return { value: role.id, label: `${roleLabel(role.name)} · ${n} user${n !== 1 ? "s" : ""}` };
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
      {error && (
        <Banner variant="danger" onClose={() => setError(null)}>
          {error}
        </Banner>
      )}

      <div style={{ maxWidth: "var(--form-max-width)" }}>
        <FormControl label="Role" htmlFor="role-select">
          <Select
            id="role-select"
            isFullWidth
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            options={roleOptions}
          />
        </FormControl>
      </div>

      {selectedRole ? (
        <DetailSection
          title={roleLabel(selectedRole.name)}
          actions={
            selectedRole.is_system ? (
              <Tag>System role</Tag>
            ) : (
              <Button variant="dangerOutline" onClick={() => setDeleteTarget(selectedRole)}>
                Delete role
              </Button>
            )
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
            {selectedRole.description && (
              <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                {selectedRole.description}
              </Text>
            )}

            {selectedRoleLocked && (
              <Banner variant="info">
                The admin role always has full access. Its permissions can&apos;t be changed.
              </Banner>
            )}

            {/* App access lives on the role; the crew app needs no setting (every crew has it). */}
            <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
              <Text as="h3" size="h3" weight="semiBold">
                App access
              </Text>
              <Toggle
                label="Back office"
                description="Users with this role can sign in to the back office. Every crew can always use the crew app."
                checked={selectedRoleLocked ? true : selectedRole.access_backoffice}
                disabled={isPending || selectedRoleLocked}
                onChange={(e) => handleBackofficeToggle(e.target.checked)}
              />
            </section>

            {permissionModules.map((mod) => (
              <section
                key={mod.module}
                style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}
              >
                <Text as="h3" size="h3" weight="semiBold">
                  {mod.label}
                </Text>
                {mod.keys.map((key) => {
                  const checked = selectedRole.permission_keys.includes(key);
                  return (
                    <Checkbox
                      key={key}
                      label={permissionLabels[key as PermissionKey]}
                      description={key}
                      checked={selectedRoleLocked ? true : checked}
                      onChange={() => handlePermissionToggle(key as PermissionKey)}
                      disabled={isPending || selectedRoleLocked}
                    />
                  );
                })}
              </section>
            ))}
          </div>
        </DetailSection>
      ) : (
        <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
          Select a role to edit permissions.
        </Text>
      )}

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRole}
        isLoading={isPending}
        object="role"
      />
    </div>
  );
}
