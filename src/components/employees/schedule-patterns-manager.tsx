"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Badge,
  Button,
  DeleteConfirmModal,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  EmptyState,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TextLink,
  badgeColor,
  toast,
  usePagedRows,
  FilterBar,
  UrlSearchInput,
  useTableSort,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { formatDate, formatDateTime } from "@/lib/format";
import { deleteRosterPattern } from "@/app/actions/schedule";

export type PatternRow = { id: string; name: string | null; effective_date: string; updatedAt: string | null; updatedBy: string | null; active: boolean };
export type PatternLog = { id: string; action: string; createdAt: string; actor: string | null; changes: { label: string; from: string; to: string }[] };

const secondary = { color: "var(--mp-colors-text-secondary)" };
const stop = (e: MouseEvent) => e.stopPropagation();

/** The weekly schedule patterns list; each row's changelog opens in a Drawer. */
export function SchedulePatternsManager({
  patterns,
  logsByPattern,
  canCreate,
  canEdit,
  canDelete,
}: {
  patterns: PatternRow[];
  logsByPattern: Record<string, PatternLog[]>;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const filtered = patterns.filter((p) => (p.name ?? "").toLowerCase().includes(q) || p.effective_date.includes(q));
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    effective: { type: "date", value: (p) => p.effective_date },
    name: { type: "text", value: (p) => p.name },
    lastUpdated: { type: "date", value: (p) => p.updatedAt },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [del, setDel] = useState<PatternRow | null>(null);
  const [logFor, setLogFor] = useState<PatternRow | null>(null);

  function handleDelete() {
    if (!del) return;
    start(async () => {
      const res = await deleteRosterPattern(del.id);
      if (!res.ok) {
        // The delete itself failed — no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Schedule deleted");
      setDel(null);
      router.refresh();
    });
  }

  if (patterns.length === 0) {
    return (
      <EmptyState
        title="No schedules"
        description="Schedules will appear here."
        action={
          canCreate ? (
            <Button variant="secondary" href="/hr/schedule/new" leftIcon={<Plus size={20} aria-hidden="true" />}>
              New shift schedule
            </Button>
          ) : undefined
        }
      />
    );
  }

  const logs = logFor ? logsByPattern[logFor.id] ?? [] : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar right={<UrlSearchInput label="Search schedules" />} />
      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or filter."
          action={
            <Button variant="secondary" href="/hr/schedule-patterns">
              Clear all filters
            </Button>
          }
        />
      ) : (
      <div>
        <Table packed="beforeLast">
          <TableHead>
            <TableRow>
              <TableHeaderCell>{sortHead("effective", "Effective date")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("lastUpdated", "Last updated")}</TableHeaderCell>
              <TableHeaderCell aria-label="Actions" />
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((p) => {
              const href = `/hr/schedule-patterns/${p.id}`;
              return (
                <TableRow key={p.id}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                      {canEdit ? <TextLink href={href}>{formatDate(p.effective_date)}</TextLink> : formatDate(p.effective_date)}
                      {p.active && <Badge color={badgeColor("active")}>Active</Badge>}
                    </span>
                  </TableCell>
                  <TableCell>{p.name ?? "—"}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {p.updatedAt ? (
                      <>
                        <Text as="span">{formatDateTime(p.updatedAt)}</Text>
                        {p.updatedBy && (
                          <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                            by {p.updatedBy}
                          </Text>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell align="right" onClick={stop}>
                    <RowActions
                      label={`Actions for the schedule from ${formatDate(p.effective_date)}`}
                      groups={[
                        [
                          { label: "Edit", href, hidden: !canEdit },
                          { label: "View changelog", onClick: () => setLogFor(p) },
                        ],
                        [{ label: "Delete", onClick: () => setDel(p), hidden: !canDelete }],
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

      <Drawer isOpen={!!logFor} onClose={() => setLogFor(null)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <DrawerHeader>
          Changelog
          <DrawerCloseButton onClose={() => setLogFor(null)} />
        </DrawerHeader>
        <DrawerBody>
          {logs.length === 0 ? (
            <Text style={secondary}>No changes recorded.</Text>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {logs.map((l) => (
                <div key={l.id} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
                  <Text as="span">
                    {l.action.charAt(0).toUpperCase() + l.action.slice(1)}
                    <span style={secondary}>
                      {l.actor ? ` by ${l.actor}` : ""} · {formatDateTime(l.createdAt)}
                    </span>
                  </Text>
                  {l.changes.map((c, i) => (
                    <Text key={i} as="span" style={secondary}>
                      {c.label}: {c.from} → {c.to}
                    </Text>
                  ))}
                </div>
              ))}
            </div>
          )}
        </DrawerBody>
      </Drawer>

      <DeleteConfirmModal
        isOpen={del !== null}
        onClose={() => setDel(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object="schedule"
        description="The shifts generated from this schedule will be removed (manual per-day edits are kept). Deleted schedules cannot be restored."
        confirmLabel="Delete schedule"
      />
    </div>
  );
}
