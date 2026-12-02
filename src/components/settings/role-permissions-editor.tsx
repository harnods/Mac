"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ActionsMenu,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  DeleteConfirmModal,
  DetailBody,
  DetailSection,
  EmptyState,
  FilterBar,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TextLink,
  Toggle,
  UrlSearchInput,
  toast,
  usePagedRows,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import type { RoleWithPermissions } from "@/app/actions/permissions";
import type { PERMISSION_MODULES, PERMISSION_LABELS, PermissionKey } from "@/lib/permissions";
import { ALL_PERMISSION_KEYS, PERMISSION_PRODUCTS, isSuperRole, roleLabel } from "@/lib/permissions";
import { setRolePermissions, setRoleBackofficeAccess, createRole, deleteRole, renameRole } from "@/app/actions/permissions";

const ROLE_NAME_MAX = 40;
const LIST = "/hr/settings/roles";

/** A role row on the index: the role plus how many users hold it. */
export type RoleListRow = RoleWithPermissions & { userCount: number };

/** "New role" in the title bar: a one-field modal, then the new role's page. */
export function NewRoleButton() {
  const router = useRouter();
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
      toast.success("Role created");
      close();
      // Straight to the new role to set its access and permissions.
      router.push(result.id ? `${LIST}/${result.id}` : LIST);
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
 * Delete a custom role (the server refuses system roles and roles still held
 * by users). Failures have no field to sit next to: a toast.
 */
function useDeleteRole(onDone: () => void) {
  const [target, setTarget] = useState<RoleWithPermissions | null>(null);
  const [pending, start] = useTransition();
  const confirm = () => {
    if (!target) return;
    const { id, name } = target;
    start(async () => {
      const res = await deleteRole(id);
      setTarget(null);
      if (!res.ok) {
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`${roleLabel(name)} deleted`);
      onDone();
    });
  };
  const modal = (
    <DeleteConfirmModal
      isOpen={!!target}
      onClose={() => setTarget(null)}
      onConfirm={confirm}
      isLoading={pending}
      object="role"
    />
  );
  return { ask: setTarget, modal };
}

/** The roles index (index-page-format.md): search, the table, the pager. */
export function RolesTable({ roles }: { roles: RoleListRow[] }) {
  const router = useRouter();
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const filtered = roles.filter((r) => roleLabel(r.name).toLowerCase().includes(q) || r.name.toLowerCase().includes(q));
  const { pageRows, pagination } = usePagedRows(filtered);
  const del = useDeleteRole(() => router.refresh());
  const total = ALL_PERMISSION_KEYS.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar right={<UrlSearchInput label="Search roles" />} />

      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search."
          action={
            <Button variant="secondary" href={LIST}>
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Role</TableHeaderCell>
                <TableHeaderCell>Back office</TableHeaderCell>
                <TableHeaderCell align="right">Users</TableHeaderCell>
                <TableHeaderCell align="right">Permissions</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((r) => {
                const href = `${LIST}/${r.id}`;
                return (
                  <TableRow key={r.id} interactive onClick={() => router.push(href)}>
                    <TableCell>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                        <TextLink
                          href={href}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            router.push(href);
                          }}
                        >
                          {roleLabel(r.name)}
                        </TextLink>
                        {r.is_system && (
                          <Badge color="announcement">
                            Default
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge color={r.access_backoffice ? "completed" : "announcement"}>
                        {r.access_backoffice ? "Allowed" : "Not allowed"}
                      </Badge>
                    </TableCell>
                    <TableCell align="right">{r.userCount}</TableCell>
                    <TableCell align="right">
                      {isSuperRole(r.name) ? "All" : `${r.permission_keys.length} of ${total}`}
                    </TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <RowActions
                        label={`Actions for ${roleLabel(r.name)}`}
                        groups={[
                          [{ label: "View details", href }],
                          [{ label: "Delete", onClick: () => del.ask(r), hidden: r.is_system || r.userCount > 0 }],
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
      {del.modal}
    </div>
  );
}

/** Rename a custom role: a one-field modal (Form.md), inline errors. */
function RenameRoleModal({ role, open, onClose }: { role: RoleWithPermissions; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(role.name);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function close() {
    setName(role.name);
    setError(null);
    setServerError(null);
    onClose();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("You must fill in role name");
      return;
    }
    start(async () => {
      const res = await renameRole(role.id, name);
      if (!res.ok) {
        if (res.field === "name") setError(res.error);
        else setServerError(res.error);
        return;
      }
      toast.success("Changes saved");
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          Edit role
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={submit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl
                label="Role name"
                htmlFor="edit-role-name"
                isRequired
                maxLength={ROLE_NAME_MAX}
                valueLength={name.length}
                isInvalid={!!error}
                errorMessage={error}
              >
                <Input
                  id="edit-role-name"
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
              <Button type="submit" isLoading={pending}>
                Save changes
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

/**
 * The role page's title-bar "Actions" (custom roles only): Edit (rename), then
 * Delete — offered once nobody holds the role.
 */
export function RoleDetailActions({ role, userCount }: { role: RoleWithPermissions; userCount: number }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const del = useDeleteRole(() => router.push(LIST));
  if (role.is_system) return null;
  return (
    <>
      <ActionsMenu
        variant="secondary"
        groups={[
          [{ label: "Edit", onClick: () => setEditOpen(true) }],
          [{ label: "Delete", onClick: () => del.ask(role), hidden: userCount > 0 }],
        ]}
      />
      <RenameRoleModal key={role.name} role={role} open={editOpen} onClose={() => setEditOpen(false)} />
      {del.modal}
    </>
  );
}

type PermissionModules = typeof PERMISSION_MODULES;
type PermissionLabelsType = typeof PERMISSION_LABELS;

/**
 * One role's access: back office on/off, then its permissions. Each change
 * saves straight away (optimistic, reverted with an inline error if refused).
 */
export function RoleAccessEditor({
  role: initialRole,
  permissionModules,
  permissionLabels,
}: {
  role: RoleWithPermissions;
  permissionModules: PermissionModules;
  permissionLabels: PermissionLabelsType;
}) {
  const [role, setRole] = useState(initialRole);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const locked = isSuperRole(role.name);

  function togglePermission(key: PermissionKey) {
    if (locked) return;
    const current = role.permission_keys;
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    setRole((r) => ({ ...r, permission_keys: next }));
    startTransition(async () => {
      const result = await setRolePermissions(role.id, next);
      if (!result.ok) {
        setError(result.error);
        setRole((r) => ({ ...r, permission_keys: current }));
      }
    });
  }

  function toggleBackoffice(allowed: boolean) {
    if (locked) return;
    setRole((r) => ({ ...r, access_backoffice: allowed }));
    startTransition(async () => {
      const result = await setRoleBackofficeAccess(role.id, allowed);
      if (!result.ok) {
        setError(result.error);
        setRole((r) => ({ ...r, access_backoffice: !allowed }));
      }
    });
  }

  return (
    <DetailBody>
      {error && (
        <Banner variant="danger" onClose={() => setError(null)}>
          {error}
        </Banner>
      )}
      {locked && (
        <Banner variant="info">
          The admin role always has full access. Its access and permissions can&apos;t be changed.
        </Banner>
      )}

      {/* App access lives on the role; the crew app needs no setting (every crew has it). */}
      <DetailSection title="App access">
        <Toggle
          label="Back office"
          description="Users with this role can sign in to the back office. Every crew can always use the crew app."
          checked={locked ? true : role.access_backoffice}
          disabled={isPending || locked}
          onChange={(e) => toggleBackoffice(e.target.checked)}
        />
      </DetailSection>

      {/* Permissions per product (Orders / Store / HR); one row per module, its
          permissions side by side. */}
      <DetailSection title="Permissions">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
          {PERMISSION_PRODUCTS.map((product) => (
            <section key={product.product} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              <Text as="h3" size="h3" weight="semiBold">
                {product.label}
              </Text>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
                {product.modules.map((moduleKey) => {
                  const mod = permissionModules.find((m) => m.module === moduleKey);
                  if (!mod) return null;
                  return (
                    <div
                      key={mod.module}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 184px) minmax(0, 1fr)",
                        columnGap: "var(--mp-spacing-6)",
                        alignItems: "center",
                      }}
                    >
                      <Text as="span" size="body">
                        {mod.label}
                      </Text>
                      <div style={{ display: "flex", flexWrap: "wrap", columnGap: "var(--mp-spacing-8)", rowGap: "var(--mp-spacing-2)" }}>
                        {mod.keys.map((key) => (
                          <Checkbox
                            key={key}
                            label={permissionLabels[key as PermissionKey]}
                            checked={locked ? true : role.permission_keys.includes(key)}
                            onChange={() => togglePermission(key as PermissionKey)}
                            disabled={isPending || locked}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </DetailSection>
    </DetailBody>
  );
}
