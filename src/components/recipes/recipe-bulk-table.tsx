"use client";
import { stationName, type Station } from "@/lib/stations";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Popover,
  PopoverDivider,
  PopoverListItem,
  Table,
  TableBody,
  TableBulkBar,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  toast,
  TableSelectLead,
  UrlSortHead,
} from "@/pixel";
import { ChevronDown } from "@/pixel/icons";
import { RecipeTableRowClient } from "./recipe-table-row";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { bulkDeleteRecipes, bulkUpdateRecipeStation } from "@/app/actions/recipes";
import type { Updater } from "@/lib/supabase/types";

export const RECIPE_COLUMNS: ColumnDef[] = [
  { key: "type", label: "Type" },
  { key: "category", label: "Station" },
  { key: "ingredients", label: "Ingredients" },
  { key: "lastUpdated", label: "Last updated", defaultHidden: true },
];

type RecipeRow = {
  id: string;
  name: string;
  recipe_type: string | null;
  station: string | null;
  updated_at: string;
  updater: Updater | null;
  recipe_items: { id: string }[];
  product: { name: string; type: string } | null;
};

type Props = {
  stations: Station[];
  recipes: RecipeRow[];
  /** Row Edit and bulk Move to Bar / Kitchen. */
  canEdit: boolean;
  /** Row Delete and bulk Delete. */
  canDelete: boolean;
};

/**
 * The recipe list as a Pixel Table: a leading checkbox column when the role
 * can edit or delete (bulk Move needs edit, bulk Delete needs delete); while
 * rows are selected the header row turns into the TableBulkBar with a
 * size="sm" Bulk actions menu (Move to <station>, Delete).
 */
export function RecipeBulkTable({ recipes, stations, canEdit, canDelete }: Props) {
  const selectable = canEdit || canDelete;
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { isVisible } = useColumnVisibility("recipes", RECIPE_COLUMNS);

  const allIds = recipes.map((r) => r.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));
  const someSelected = selected.size > 0;
  const n = selected.size;
  const noun = (count: number) => (count === 1 ? "recipe" : "recipes");

  // Esc clears the selection (the bulk bar's hint), unless the modal is open.
  useEffect(() => {
    if (!someSelected || deleteOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(new Set());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [someSelected, deleteOpen]);

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(allIds));
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleBulkDelete() {
    startTransition(async () => {
      const res = await bulkDeleteRecipes([...selected]);
      if (!res.ok) { setServerError(res.error); return; }
      toast.success(`${n} ${noun(n)} deleted`);
      setSelected(new Set());
      setDeleteOpen(false);
      router.refresh();
    });
  }

  function handleBulkSetCategory(station: string) {
    setBulkMenuOpen(false);
    const count = selected.size;
    startTransition(async () => {
      const res = await bulkUpdateRecipeStation([...selected], station);
      if (!res.ok) {
        // A failed bulk move has no field to sit under (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`${count} ${noun(count)} moved to ${stationName(station, stations)}`);
      setSelected(new Set());
      router.refresh();
    });
  }

  const visibleCount = [
    true, // name (with the select checkbox)
    isVisible("type"),
    isVisible("category"),
    isVisible("ingredients"),
    isVisible("lastUpdated"),
    true, // actions
  ].filter(Boolean).length;

  const selectAll = (
    <Checkbox
      aria-label="Select all rows"
      checked={allSelected}
      isIndeterminate={someSelected && !allSelected}
      onChange={toggleAll}
    />
  );

  return (
    <>
      <Table>
        <TableHead>
          <TableRow>
            {someSelected && selectable ? (
              <TableHeaderCell colSpan={visibleCount}>
                <TableBulkBar
                  hint={
                    <>
                      Press <kbd className="pxl-datatable__kbd">Esc</kbd> to clear
                    </>
                  }
                >
                  <span className="pxl-datatable__select" onClick={(e) => e.stopPropagation()}>
                    {selectAll}
                  </span>
                  <span className="pxl-datatable__bulkbar-count">{n} selected</span>
                  <Popover
                    isOpen={bulkMenuOpen}
                    onClose={() => setBulkMenuOpen(false)}
                    placement="bottom-start"
                    trigger={
                      <Button
                        variant="secondary"
                        size="sm"
                        rightIcon={<ChevronDown size={16} aria-hidden="true" />}
                        aria-expanded={bulkMenuOpen}
                        isLoading={pending && !deleteOpen}
                        onClick={() => setBulkMenuOpen((o) => !o)}
                      >
                        Bulk actions
                      </Button>
                    }
                  >
                    {canEdit && (
                      <>
                        {stations.map((st) => (
                          <PopoverListItem key={st.code} onClick={() => handleBulkSetCategory(st.code)}>
                            Move to {st.name}
                          </PopoverListItem>
                        ))}
                      </>
                    )}
                    {canEdit && canDelete && <PopoverDivider />}
                    {canDelete && (
                      <PopoverListItem
                        onClick={() => {
                          setBulkMenuOpen(false);
                          setServerError(null);
                          setDeleteOpen(true);
                        }}
                      >
                        Delete
                      </PopoverListItem>
                    )}
                  </Popover>
                </TableBulkBar>
              </TableHeaderCell>
            ) : (
              <>
                <TableHeaderCell>
                  <TableSelectLead control={selectable ? selectAll : undefined}>
                    <UrlSortHead colKey="name" type="text">Name</UrlSortHead>
                  </TableSelectLead>
                </TableHeaderCell>
                {isVisible("type") && <TableHeaderCell><UrlSortHead colKey="recipe_type" type="text">Type</UrlSortHead></TableHeaderCell>}
                {isVisible("category") && <TableHeaderCell><UrlSortHead colKey="station" type="text">Station</UrlSortHead></TableHeaderCell>}
                {/* A count of ingredient rows: the server can't order by it. */}
                {isVisible("ingredients") && <TableHeaderCell align="right">Ingredients</TableHeaderCell>}
                {isVisible("lastUpdated") && <TableHeaderCell><UrlSortHead colKey="updated_at" type="date">Last updated</UrlSortHead></TableHeaderCell>}
                <TableHeaderCell aria-label="Actions" />
              </>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {recipes.map((r) => (
            <RecipeTableRowClient
              key={r.id}
              id={r.id}
              name={r.name}
              productType={r.recipe_type ?? r.product?.type ?? null}
              station={stationName(r.station, stations)}
              ingredientCount={r.recipe_items.length}
              updatedAt={r.updated_at}
              updater={r.updater}
              canEdit={canEdit}
              canDelete={canDelete}
              isSelected={selected.has(r.id)}
              select={
                selectable ? (
                  <Checkbox
                    aria-label={`Select ${r.name}`}
                    checked={selected.has(r.id)}
                    onChange={() => toggleOne(r.id)}
                  />
                ) : undefined
              }
              showType={isVisible("type")}
              showCategory={isVisible("category")}
              showIngredients={isVisible("ingredients")}
              showLastUpdated={isVisible("lastUpdated")}
            />
          ))}
        </TableBody>
      </Table>

      {/* Bulk delete — confirm first (rule/btn-danger-confirm) */}
      <Modal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} size="md">
        <ModalContent>
          <ModalHeader>
            Delete {n} {noun(n)}?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <Text>Deleted {noun(n)} cannot be restored. Their ingredient lists are removed too.</Text>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleBulkDelete} isLoading={pending}>
                Delete {noun(n)}
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
