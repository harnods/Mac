"use client";

import { useSearchParams } from "next/navigation";
import {
  Badge, Button, EmptyState, FilterBar, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow,
  Text, TextLink, UrlFilterSelect, UrlSearchInput, badgeColor, usePagedRows, useTableSort,
} from "@/pixel";
import type { PlatformUser } from "@/app/actions/platform";
import { roleLabel } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/format";

/**
 * Users across tenants. With `tenants` it is the all-users list (tenant column
 * and filter); without, the users of the one tenant whose page it sits on.
 */
export function PlatformUsersTable({
  users,
  tenants,
  basePath,
}: {
  users: PlatformUser[];
  tenants?: { id: string; name: string }[];
  basePath: string;
}) {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const tenantFilter = tenants ? params.get("tenant") : null;
  const statusFilter = params.get("status");
  const filtered = users.filter(
    (u) =>
      (!q || (u.full_name ?? "").toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
      (!tenantFilter || u.tenant_id === tenantFilter) &&
      (!statusFilter || (statusFilter === "revoked" ? !!u.revoked_at : !u.revoked_at)),
  );
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    name: { type: "text", value: (u) => u.full_name },
    tenant: { type: "text", value: (u) => u.tenantName },
    role: { type: "text", value: (u) => (u.is_owner ? "Account owner" : roleLabel(u.role)) },
    status: { type: "text", value: (u) => (u.revoked_at ? "Revoked" : "Active") },
    signedUp: { type: "date", value: (u) => u.created_at },
    lastSignIn: { type: "date", value: (u) => u.last_sign_in_at },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  if (users.length === 0) {
    return <EmptyState inline={!tenants} title="No users" description="Users will appear here." />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        left={
          <>
            {tenants && (
              <UrlFilterSelect param="tenant" placeholder="Tenant" options={tenants.map((t) => ({ value: t.id, label: t.name }))} />
            )}
            <UrlFilterSelect
              param="status"
              placeholder="Status"
              isSearchable={false}
              options={[
                { value: "active", label: "Active" },
                { value: "revoked", label: "Revoked" },
              ]}
            />
          </>
        }
        right={<UrlSearchInput label="Search users" />}
      />
      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or filter."
          action={
            <Button variant="secondary" href={basePath}>
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
                {tenants && <TableHeaderCell>{sortHead("tenant", "Tenant")}</TableHeaderCell>}
                <TableHeaderCell>{sortHead("role", "Role")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("signedUp", "Signed up")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("lastSignIn", "Last sign-in")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <Text as="span" size="body">
                      {u.full_name || "—"}
                    </Text>
                    <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                      {u.email}
                    </Text>
                  </TableCell>
                  {tenants && (
                    <TableCell>
                      <TextLink href={`/platform/tenants/${u.tenant_id}`}>{u.tenantName}</TextLink>
                    </TableCell>
                  )}
                  <TableCell>{u.is_owner ? "Account owner" : roleLabel(u.role)}</TableCell>
                  <TableCell>
                    <Badge color={badgeColor(u.revoked_at ? "inactive" : "active")}>{u.revoked_at ? "Revoked" : "Active"}</Badge>
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatDate(u.created_at)}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {u.last_sign_in_at ? formatDateTime(u.last_sign_in_at) : "Never"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
    </div>
  );
}
