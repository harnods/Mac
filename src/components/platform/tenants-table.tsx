"use client";

import { useSearchParams } from "next/navigation";
import {
  Button, EmptyState, FilterBar, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow,
  TextLink, UrlSearchInput, usePagedRows, useTableSort,
} from "@/pixel";
import type { PlatformTenant } from "@/app/actions/platform";
import { MODULES, hasModule } from "@/lib/modules";
import { formatDate } from "@/lib/format";

/** The modules a tenant has on, by label, in catalogue order. */
const moduleLabels = (modules: string[]) =>
  MODULES.filter((m) => hasModule(modules, m.key)).map((m) => m.label).join(", ") || "None";

export function TenantsTable({ tenants }: { tenants: PlatformTenant[] }) {
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const filtered = tenants.filter((t) => !q || t.name.toLowerCase().includes(q) || t.slug.includes(q));
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    name: { type: "text", value: (t) => t.name },
    slug: { type: "text", value: (t) => t.slug },
    users: { type: "number", value: (t) => t.userCount },
    modules: { type: "text", value: (t) => moduleLabels(t.modules) },
    created: { type: "date", value: (t) => t.created_at },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  if (tenants.length === 0) {
    return <EmptyState title="No tenants" description="Tenants will appear here." />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar right={<UrlSearchInput label="Search tenants" />} />
      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search."
          action={
            <Button variant="secondary" href="/platform/tenants">
              Clear search
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("name", "Business name")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("slug", "Short name")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("users", "Active users")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("modules", "Modules")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("created", "Created")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <TextLink href={`/platform/tenants/${t.id}`}>{t.name}</TextLink>
                  </TableCell>
                  <TableCell>{t.slug}</TableCell>
                  <TableCell>{t.userCount}</TableCell>
                  <TableCell>{moduleLabels(t.modules)}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatDate(t.created_at)}</TableCell>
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
