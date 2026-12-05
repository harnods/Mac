"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  EmptyState,
  FilterBar,
  Input,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextLink,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { NewSupplierButton, SupplierFormDialog, SupplierDeleteDialog } from "@/components/purchasing/supplier-dialogs";
import { waLink } from "@/lib/whatsapp";
import type { SupplierWithPics } from "@/lib/supabase/types";

export type SupplierListRow = SupplierWithPics & { ingredientCount: number };

const stop = (e: MouseEvent) => e.stopPropagation();

/**
 * The supplier list body (index-page-format.md): a search on the right of the
 * filter bar, then the Pixel Table; Edit and Delete open Pixel modals.
 */
export function SuppliersManager({ suppliers, canEdit }: { suppliers: SupplierListRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<SupplierWithPics | null>(null);
  const [del, setDel] = useState<SupplierWithPics | null>(null);

  const filtered = suppliers.filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()));
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    supplier: { type: "text", value: (s) => s.name },
    pic: { type: "text", value: (s) => s.supplier_pics[0]?.name },
    ingredients: { type: "number", value: (s) => s.ingredientCount },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  if (suppliers.length === 0) {
    return (
      <EmptyState
        title="No suppliers"
        description="Suppliers will appear here."
        action={canEdit ? <NewSupplierButton variant="secondary" /> : undefined}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        right={
          <Input
            variant="search"
            aria-label="Search suppliers"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ("")}
            style={{ minWidth: "var(--mp-spacing-64)" }}
          />
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search."
          action={
            <Button variant="secondary" onClick={() => setQ("")}>
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table packed="beforeLast">
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("supplier", "Supplier")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("pic", "PIC & WhatsApp")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("ingredients", "Ingredients")}</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((s) => {
                const href = `/purchasing/suppliers/${s.id}`;
                return (
                  <TableRow key={s.id} interactive onClick={() => router.push(href)}>
                    <TableCell>
                      <Button variant="textLink" href={href} onClick={stop}>
                        {s.name}
                      </Button>
                    </TableCell>
                    <TableCell>
                      {s.supplier_pics.length === 0
                        ? "—"
                        : s.supplier_pics.map((p) => (
                            <span
                              key={p.id}
                              style={{ display: "flex", flexWrap: "wrap", columnGap: "var(--mp-spacing-2)" }}
                            >
                              <span>{p.name}</span>
                              {p.whatsapp && (
                                <TextLink
                                  href={waLink(p.whatsapp)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={stop}
                                >
                                  {p.whatsapp}
                                </TextLink>
                              )}
                            </span>
                          ))}
                    </TableCell>
                    <TableCell align="right">{s.ingredientCount}</TableCell>
                    <TableCell align="right" onClick={stop}>
                      <RowActions
                        label={`Actions for ${s.name}`}
                        groups={[
                          [
                            { label: "View details", href },
                            { label: "Edit", onClick: () => setEditing(s), hidden: !canEdit },
                          ],
                          [{ label: "Delete", onClick: () => setDel(s), hidden: !canEdit }],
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

      <SupplierFormDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} supplier={editing} />
      <SupplierDeleteDialog supplier={del} open={!!del} onOpenChange={(o) => !o && setDel(null)} />
    </div>
  );
}
