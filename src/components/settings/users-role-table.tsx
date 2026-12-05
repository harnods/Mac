"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import {
  Avatar,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  EmptyState,
  FilterBar,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TextLink,
  UrlFilterSelect,
  UrlPagination,
  UrlSearchInput,
  UrlSortHead,
  parsePageSize,
  parseSort,
  sortRows,
  type SortValue,
  Toggle,
  badgeColor,
  toast,
} from "@/pixel";
import type { RoleWithPermissions, UserWithRole } from "@/app/actions/permissions";
import {
  setUserRole,
  revokeUserAccess,
  resetUserPassword,
} from "@/app/actions/permissions";
import { roleLabel, DEFAULT_CREW_PASSWORD } from "@/lib/permissions";
import { formatDateTime } from "@/lib/format";
import { Crown } from "@/pixel/icons";

type Props = {
  roles: RoleWithPermissions[];
  users: UserWithRole[];
  currentUserId: string;
};

const userName = (u: UserWithRole | null) => u?.full_name || u?.email || "";

export function UsersRoleTable({ roles, users: initialUsers, currentUserId }: Props) {
  const [users, setUsers] = useState<UserWithRole[]>(initialUsers);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Reset-password modal state.
  const [resetTarget, setResetTarget] = useState<UserWithRole | null>(null);
  const [forceChange, setForceChange] = useState(true);
  const [resetDone, setResetDone] = useState(false);

  // Revoke-access confirm.
  const [revokeTarget, setRevokeTarget] = useState<UserWithRole | null>(null);

  function openReset(user: UserWithRole) {
    setResetTarget(user);
    setForceChange(true);
    setResetDone(false);
  }

  function handleReset() {
    if (!resetTarget) return;
    const id = resetTarget.id;
    startTransition(async () => {
      const result = await resetUserPassword(id, forceChange);
      if (!result.ok) {
        setError(result.error);
        setResetTarget(null);
        return;
      }
      setResetDone(true);
    });
  }

  function patchUser(userId: string, patch: Partial<UserWithRole>) {
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...patch } : u)));
  }

  function handleRoleChange(userId: string, newRole: string) {
    const prev = users.find((u) => u.id === userId)?.role;
    if (prev === newRole) return;
    patchUser(userId, { role: newRole });
    startTransition(async () => {
      const result = await setUserRole(userId, newRole);
      if (!result.ok) {
        setError(result.error);
        patchUser(userId, { role: prev });
      }
    });
  }

  function handleRevoke() {
    if (!revokeTarget) return;
    const user = revokeTarget;
    startTransition(async () => {
      const result = await revokeUserAccess(user.id);
      if (!result.ok) {
        setError(result.error);
        setRevokeTarget(null);
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setRevokeTarget(null);
      toast.success("Access revoked");
    });
  }

  const roleOptions = roles.map((r) => ({ value: r.name, label: roleLabel(r.name) }));

  // Filter bar + pager (index-page-format.md), kept in the URL like every list.
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const roleFilter = params.get("role");
  const crewFilter = params.get("crew");
  const perPage = parsePageSize(params.get("size") ?? undefined);
  const filtered = users.filter(
    (u) =>
      (!q || (u.full_name ?? "").toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
      (!roleFilter || u.role === roleFilter) &&
      (!crewFilter || (crewFilter === "crew" ? !!u.crew : !u.crew)),
  );
  // Paged through the URL, so the sort lives there too (?sort=&dir=) and goes back to page 1.
  const sortParam = params.get("sort") ?? undefined;
  const sort = parseSort({ sort: sortParam, dir: params.get("dir") ?? undefined }, ["name", "crew", "last_active", "role"] as const, {
    key: "name",
    dir: "asc",
  });
  const SORT_BY: Record<typeof sort.key, { type: "text" | "date"; value: (u: UserWithRole) => SortValue }> = {
    name: { type: "text", value: (u) => u.full_name },
    crew: { type: "text", value: (u) => u.crew?.name },
    last_active: { type: "date", value: (u) => u.last_active_at },
    role: { type: "text", value: (u) => roleLabel(u.role) },
  };
  const sorted = sortParam ? sortRows(filtered, SORT_BY[sort.key].value, SORT_BY[sort.key].type, sort.dir) : filtered;
  const pageCount = Math.max(1, Math.ceil(sorted.length / perPage));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), pageCount);
  const shown = sorted.slice((page - 1) * perPage, page * perPage);
  const isFiltered = !!(q || roleFilter || crewFilter);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      {error && (
        <Banner variant="danger" onClose={() => setError(null)}>
          {error}
        </Banner>
      )}

      {users.length > 0 && (
        <FilterBar
          left={
            <>
              <UrlFilterSelect param="role" placeholder="Role" options={roleOptions} />
              <UrlFilterSelect
                param="crew"
                placeholder="Crew"
                isSearchable={false}
                options={[
                  { value: "crew", label: "Crew" },
                  { value: "not-crew", label: "Not crew" },
                ]}
              />
            </>
          }
          right={<UrlSearchInput label="Search users" />}
        />
      )}

      {users.length === 0 ? (
        <EmptyState title="No users" description="Users will appear here." />
      ) : filtered.length === 0 && isFiltered ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or filter."
          action={
            <Button variant="secondary" href="/hr/settings/users">
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell><UrlSortHead colKey="name" type="text">Name</UrlSortHead></TableHeaderCell>
                <TableHeaderCell><UrlSortHead colKey="crew" type="text">Crew</UrlSortHead></TableHeaderCell>
                <TableHeaderCell><UrlSortHead colKey="last_active" type="date">Last active</UrlSortHead></TableHeaderCell>
                <TableHeaderCell><UrlSortHead colKey="role" type="text">Role</UrlSortHead></TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((user) => {
                const canRevoke = !user.is_owner && user.id !== currentUserId;
                return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                        <Text as="span" size="body">
                          {user.full_name ?? "—"}
                        </Text>
                        {user.is_owner && (
                          <Badge color="warning">
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
                              <Crown size={14} aria-hidden="true" />
                              Account owner
                            </span>
                          </Badge>
                        )}
                      </span>
                      <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                        {user.email}
                      </Text>
                    </TableCell>
                    <TableCell>
                      {/* Every crew is a user; a user is crew only when linked to a crew record. */}
                      {user.crew ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
                          <Avatar src={user.crew.photoUrl ?? undefined} alt={user.crew.name} fallback={user.crew.name} />
                          <TextLink href={`/hr/crew/${user.crew.id}`}>{user.crew.name}</TextLink>
                          {user.crew.left && <Badge color={badgeColor("inactive")}>Left</Badge>}
                        </span>
                      ) : (
                        <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>
                          Not crew
                        </Text>
                      )}
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {user.last_active_at ? formatDateTime(user.last_active_at) : "Never"}
                    </TableCell>
                    <TableCell>
                      {user.is_owner ? (
                        roleLabel(user.role)
                      ) : (
                        <Select
                          aria-label={`Role for ${userName(user)}`}
                          value={user.role}
                          disabled={isPending}
                          onChange={(e) => handleRoleChange(user.id, e.target.value)}
                          options={roleOptions}
                        />
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {!user.is_owner && (
                        <RowActions
                          label={`Actions for ${userName(user)}`}
                          groups={[
                            [{ label: "Reset password", onClick: () => openReset(user) }],
                            [{ label: "Revoke access", onClick: () => setRevokeTarget(user), hidden: !canRevoke }],
                          ]}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <UrlPagination page={page} total={filtered.length} perPage={perPage} />
        </div>
      )}

      {/* Reset password: confirm, then show the temporary password. */}
      <Modal isOpen={resetTarget !== null} onClose={() => setResetTarget(null)} size="md">
        <ModalContent>
          <ModalHeader>
            {resetDone ? "Password reset" : "Reset password"}
            <ModalCloseButton />
          </ModalHeader>
          {resetDone ? (
            <>
              <ModalBody>
                <Text as="p" size="body">
                  {userName(resetTarget)}&rsquo;s password is now{" "}
                  <Text as="span" size="body" weight="semiBold">
                    {DEFAULT_CREW_PASSWORD}
                  </Text>
                  .
                  {forceChange
                    ? " They’ll be asked to set a new password on their next login."
                    : " They can sign in with this password right away."}
                </Text>
              </ModalBody>
              <ModalFooter>
                <ButtonGroup footer>
                  <Button variant="primary" onClick={() => setResetTarget(null)}>
                    Done
                  </Button>
                </ButtonGroup>
              </ModalFooter>
            </>
          ) : (
            <>
              <ModalBody>
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                  <Text as="p" size="body">
                    {userName(resetTarget)}&rsquo;s password will be reset to{" "}
                    <Text as="span" size="body" weight="semiBold">
                      {DEFAULT_CREW_PASSWORD}
                    </Text>
                    .
                  </Text>
                  <Toggle
                    label="Require password change on login"
                    description={
                      forceChange
                        ? "The crew must set their own password on their next login."
                        : `The crew keeps signing in with ${DEFAULT_CREW_PASSWORD} until they change it themselves.`
                    }
                    checked={forceChange}
                    onChange={(e) => setForceChange(e.target.checked)}
                    disabled={isPending}
                  />
                </div>
              </ModalBody>
              <ModalFooter>
                <ButtonGroup footer>
                  <Button variant="ghost" onClick={() => setResetTarget(null)}>
                    Cancel
                  </Button>
                  <Button variant="primary" onClick={handleReset} isLoading={isPending}>
                    Reset password
                  </Button>
                </ButtonGroup>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      {/* Revoke access: destructive, so confirm first. */}
      <Modal isOpen={revokeTarget !== null} onClose={() => setRevokeTarget(null)} size="sm">
        <ModalContent>
          <ModalHeader>
            Revoke access?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            {userName(revokeTarget)} will no longer be able to sign in. The employee record is kept.
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setRevokeTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleRevoke} isLoading={isPending}>
                Revoke access
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
