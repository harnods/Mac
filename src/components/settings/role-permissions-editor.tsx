"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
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
  const router = useRouter();
  const [role, setRole] = useState(initialRole);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(initialRole.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, startSavingName] = useTransition();
  const locked = isSuperRole(role.name);

  // The name saves when you leave the field (or press Enter), like the
  // toggles and ticks below; default roles keep their names.
  function saveName() {
    const next = name.trim();
    if (role.is_system || next === role.name) return;
    if (!next) {
      setNameError("You must fill in role name");
      return;
    }
    startSavingName(async () => {
      const res = await renameRole(role.id, next);
      if (!res.ok) {
        if (res.field === "name") setNameError(res.error);
        else setError(res.error);
        return;
      }
      setRole((r) => ({ ...r, name: next }));
      setName(next);
      toast.success("Changes saved");
      router.refresh(); // the title and breadcrumb show the new name
    });
  }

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

      {/* The role: its name, then back-office access (the crew app needs no
          setting — every crew has it). */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)", maxWidth: "var(--form-max-width)" }}>
        <FormControl
          label="Role name"
          htmlFor="role-name"
          isRequired
          maxLength={ROLE_NAME_MAX}
          valueLength={name.length}
          isInvalid={!!nameError}
          errorMessage={nameError ?? undefined}
          helpText={role.is_system ? "Super admin and Crew are default roles; their names can't change." : undefined}
        >
          <Input
            id="role-name"
            value={role.is_system ? roleLabel(role.name) : name}
            maxLength={ROLE_NAME_MAX}
            isFullWidth
            disabled={role.is_system || savingName}
            isInvalid={!!nameError}
            onChange={(e) => {
              setName(e.target.value);
              setNameError(null);
            }}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                saveName();
              }
            }}
          />
        </FormControl>
        <Toggle
          label="Back office"
          description="Users with this role can sign in to the back office. Every crew can always use the crew app."
          checked={locked ? true : role.access_backoffice}
          disabled={isPending || locked}
          onChange={(e) => toggleBackoffice(e.target.checked)}
        />
      </div>

      {/* Permissions per product (Orders / Store / HR), as Atlassian lays out a
          permission scheme: one table per group, one row per module, and the
          same columns all the way down — View, the module's main "manage"
          right, then anything extra — so ticks line up and scan at a glance. */}
      <DetailSection title="Permissions">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
          {PERMISSION_PRODUCTS.map((product) => (
            <section key={product.product} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
              <Text as="h3" size="h3" weight="semiBold">
                {product.label}
              </Text>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell style={{ width: "22%" }}>Module</TableHeaderCell>
                    <TableHeaderCell style={{ width: "12%" }}>View</TableHeaderCell>
                    <TableHeaderCell style={{ width: "30%" }}>Manage</TableHeaderCell>
                    <TableHeaderCell>Other</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {product.modules.map((moduleKey) => {
                    const mod = permissionModules.find((m) => m.module === moduleKey);
                    if (!mod) return null;
                    const keys = mod.keys as readonly PermissionKey[];
                    const view = keys.find((k) => k.endsWith(":read"));
                    const [manage, ...other] = keys.filter((k) => k !== view);
                    const box = (key: PermissionKey, withLabel: boolean) => (
                      <Checkbox
                        key={key}
                        label={withLabel ? permissionLabels[key] : undefined}
                        aria-label={`${mod.label}: ${permissionLabels[key]}`}
                        checked={locked ? true : role.permission_keys.includes(key)}
                        onChange={() => togglePermission(key)}
                        disabled={isPending || locked}
                      />
                    );
                    return (
                      <TableRow key={mod.module}>
                        <TableCell>{mod.label}</TableCell>
                        <TableCell>
                          {view ? (
                            // A label-less box: hold it to the label line height so it lines up with Manage.
                            <span style={{ display: "inline-flex", alignItems: "center", height: "var(--mp-sizes-5)" }}>
                              {box(view, false)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>{manage ? box(manage, true) : "—"}</TableCell>
                        <TableCell>
                          {other.length === 0 ? (
                            "—"
                          ) : (
                            <span style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
                              {other.map((k) => box(k, true))}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </section>
          ))}
        </div>
      </DetailSection>
    </DetailBody>
  );
}
