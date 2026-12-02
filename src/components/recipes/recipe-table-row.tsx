"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { TableSelectLead, RowActions, TableCell, TableRow, Text, TextLink } from "@/pixel";
import { formatDate, updaterName } from "@/lib/format";
import { RecipeDeleteDialog } from "./recipe-delete-dialog";
import type { Updater } from "@/lib/supabase/types";

type Props = {
  id: string;
  name: string;
  productType: string | null;
  station: string | null;
  ingredientCount: number;
  updatedAt: string;
  updater: Updater | null;
  /** Edit in the row menu. */
  canEdit: boolean;
  /** Delete in the row menu. */
  canDelete: boolean;
  isSelected?: boolean;
  /** The row's select checkbox (bulk select), drawn inside the first cell. */
  select?: ReactNode;
  showType?: boolean;
  showCategory?: boolean;
  showIngredients?: boolean;
  showLastUpdated?: boolean;
};

export function RecipeTableRowClient({
  id, name, productType, station, ingredientCount, updatedAt, updater, canEdit, canDelete, isSelected = false, select,
  showType = true, showCategory = true, showIngredients = true, showLastUpdated = true,
}: Props) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const href = `/recipes/${id}`;

  const typeLabel =
    productType === "wip"      ? "For prep item"
    : productType === "product"  ? "Product"
    : productType === "prep_item" ? "For prep item"      // legacy: inferred from item type
    : null;

  return (
    <>
      {/* The whole row opens the recipe; cells with their own controls stop the click. */}
      <TableRow interactive selected={isSelected} onClick={() => router.push(href)}>
        <TableCell>
          <TableSelectLead control={select}>
            <TextLink
              href={href}
              onClick={(e) => {
                e.stopPropagation();
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                router.push(href);
              }}
            >
              {name}
            </TextLink>
          </TableSelectLead>
        </TableCell>
        {showType && <TableCell>{typeLabel ?? "—"}</TableCell>}
        {showCategory && <TableCell>{station ? (station === "bar" ? "Bar" : "Kitchen") : "—"}</TableCell>}
        {showIngredients && <TableCell align="right">{ingredientCount}</TableCell>}
        {showLastUpdated && (
          <TableCell className="pxl-datatable__td--nowrap">
            <Text as="span">{formatDate(updatedAt)}</Text>
            <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
              {updaterName(updater)}
            </Text>
          </TableCell>
        )}
        <TableCell align="right">
          <RowActions
            label={`Actions for ${name}`}
            groups={[
              [
                { label: "View details", href },
                { label: "Edit", href: `${href}/edit`, hidden: !canEdit },
              ],
              [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
            ]}
          />
        </TableCell>
      </TableRow>

      {canDelete && (
        <RecipeDeleteDialog id={id} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} />
      )}
    </>
  );
}
