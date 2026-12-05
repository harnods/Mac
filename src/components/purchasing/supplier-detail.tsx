"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  DetailBody,
  DetailSection,
  EmptyState,
  FormControl,
  InfoList,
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
  badgeColor,
  toast,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { addItemSuppliers, removeItemSupplier, setPrimaryItemSupplier } from "@/app/actions/item-suppliers";
import { formatDate } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import type { SupplierWithPics } from "@/lib/supabase/types";

export type SupplierIngredientRow = {
  itemId: string;
  name: string;
  categoryName: string | null;
  isPrimary: boolean;
  /** Name of the ingredient's primary supplier (this one or another). */
  primarySupplierName: string | null;
  updatedAt: string;
  updaterLabel: string | null;
};

type IngredientOption = { id: string; name: string; categoryName: string | null };

const stop = (e: MouseEvent) => e.stopPropagation();
const secondary = { color: "var(--mp-colors-text-secondary)" };

/**
 * The supplier detail body (details-page-format.md § C, master data): the
 * supplier info rows, then its ingredients in a Pixel Table with search,
 * "Add ingredients", Set as primary and Remove. The title bar (with Edit /
 * Delete) is the page's.
 */
export function SupplierDetail({
  supplier,
  ingredients,
  ingredientOptions,
  canEditIngredients,
}: {
  supplier: SupplierWithPics;
  ingredients: SupplierIngredientRow[];
  ingredientOptions: IngredientOption[];
  canEditIngredients: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<SupplierIngredientRow | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const filtered = ingredients.filter((r) => {
    const term = q.trim().toLowerCase();
    return !term || r.name.toLowerCase().includes(term) || (r.categoryName ?? "").toLowerCase().includes(term);
  });

  const { rows: sorted, sortHead } = useTableSort(filtered, {
    ingredient: { type: "text", value: (r) => r.name },
    category: { type: "text", value: (r) => r.categoryName ?? "Uncategorized" },
    primary: { type: "text", value: (r) => (r.isPrimary ? "Primary" : r.primarySupplierName) },
    updated: { type: "date", value: (r) => r.updatedAt },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  function makePrimary(row: SupplierIngredientRow) {
    start(async () => {
      const res = await setPrimaryItemSupplier(row.itemId, supplier.id);
      if (!res.ok) {
        // A menu action failing on the server: no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`${supplier.name} is now the primary supplier for ${row.name}`);
      router.refresh();
    });
  }

  function closeRemove() {
    setRemoving(null);
    setRemoveError(null);
  }

  function remove() {
    if (!removing) return;
    start(async () => {
      const res = await removeItemSupplier(removing.itemId, supplier.id);
      if (!res.ok) {
        setRemoveError(res.error);
        return;
      }
      toast.success(`${removing.name} removed`);
      closeRemove();
      router.refresh();
    });
  }

  return (
    <DetailBody>
      <DetailSection title="Supplier info">
        <InfoList
          rows={[
            {
              label: "PIC",
              value:
                supplier.supplier_pics.length === 0
                  ? null
                  : supplier.supplier_pics.map((p) => (
                      <span key={p.id} style={{ display: "flex", flexWrap: "wrap", columnGap: "var(--mp-spacing-2)" }}>
                        <span>{p.name}</span>
                        {p.whatsapp && (
                          <TextLink href={waLink(p.whatsapp)} target="_blank" rel="noopener noreferrer">
                            {p.whatsapp}
                          </TextLink>
                        )}
                      </span>
                    )),
            },
          ]}
        />
      </DetailSection>

      <DetailSection
        title={`Ingredients (${ingredients.length})`}
        actions={
          <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
            {ingredients.length > 0 && (
              <Input
                variant="search"
                aria-label="Search ingredients"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onClear={() => setQ("")}
                style={{ minWidth: "var(--mp-spacing-64)" }}
              />
            )}
            {canEditIngredients && (
              <Button variant="secondary" onClick={() => setAddOpen(true)}>
                Add ingredients
              </Button>
            )}
          </div>
        }
      >
        {ingredients.length === 0 ? (
          <Text style={secondary}>No ingredients linked to this supplier yet.</Text>
        ) : filtered.length === 0 ? (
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
                  <TableHeaderCell>{sortHead("ingredient", "Ingredient")}</TableHeaderCell>
                  <TableHeaderCell>{sortHead("category", "Category")}</TableHeaderCell>
                  <TableHeaderCell>{sortHead("primary", "Primary supplier")}</TableHeaderCell>
                  <TableHeaderCell>{sortHead("updated", "Last updated")}</TableHeaderCell>
                  <TableHeaderCell aria-label="Actions" />
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((r) => {
                  const href = `/inventory/ingredients/${r.itemId}`;
                  return (
                    <TableRow key={r.itemId} interactive onClick={() => router.push(href)}>
                      <TableCell>
                        <Button variant="textLink" href={href} onClick={stop}>
                          {r.name}
                        </Button>
                      </TableCell>
                      <TableCell>{r.categoryName ?? "Uncategorized"}</TableCell>
                      <TableCell>
                        {r.isPrimary ? <Badge color={badgeColor("active")}>Primary</Badge> : (r.primarySupplierName ?? "—")}
                      </TableCell>
                      <TableCell className="pxl-datatable__td--nowrap">
                        <Text as="span">{formatDate(r.updatedAt)}</Text>
                        {r.updaterLabel && (
                          <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                            {r.updaterLabel}
                          </Text>
                        )}
                      </TableCell>
                      <TableCell align="right" onClick={stop}>
                        <RowActions
                          label={`Actions for ${r.name}`}
                          groups={[
                            [
                              { label: "View ingredient", href },
                              {
                                label: "Set as primary",
                                onClick: () => makePrimary(r),
                                hidden: !canEditIngredients || r.isPrimary || pending,
                              },
                            ],
                            [{ label: "Remove", onClick: () => setRemoving(r), hidden: !canEditIngredients }],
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
      </DetailSection>

      {canEditIngredients && (
        <AddIngredientsDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          supplierId={supplier.id}
          options={ingredientOptions.filter((o) => !ingredients.some((r) => r.itemId === o.id))}
        />
      )}

      {/* Remove the link — confirm first (rule/btn-danger-confirm) */}
      <Modal isOpen={!!removing} onClose={closeRemove} size="md">
        <ModalContent>
          <ModalHeader>
            Remove {removing?.name}?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              {removeError && <Banner variant="danger">{removeError}</Banner>}
              <Text>
                {removing?.isPrimary
                  ? `${supplier.name} is the primary supplier for this ingredient. Its next supplier (if any) will become primary.`
                  : `${removing?.name} will no longer be linked to ${supplier.name}.`}
              </Text>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={closeRemove}>
                Cancel
              </Button>
              <Button variant="danger" onClick={remove} isLoading={pending}>
                Remove ingredient
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </DetailBody>
  );
}

/** Multi-select ingredients to link to this supplier (add only). */
function AddIngredientsDialog({
  open,
  onOpenChange,
  supplierId,
  options,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplierId: string;
  options: IngredientOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const term = search.trim().toLowerCase();
  const visible = term
    ? options.filter((o) => `${o.name} ${o.categoryName ?? ""}`.toLowerCase().includes(term))
    : options;

  function close() {
    setPicked(new Set());
    setSearch("");
    setError(null);
    setServerError(null);
    onOpenChange(false);
  }

  function toggle(id: string) {
    setError(null);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function submit() {
    if (picked.size === 0) {
      setError("You must select at least one ingredient");
      return;
    }
    start(async () => {
      const res = await addItemSuppliers({ itemIds: [...picked], supplierIds: [supplierId] });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(`${res.added ?? picked.size} ingredient${(res.added ?? picked.size) === 1 ? "" : "s"} added`);
      close();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          Add ingredients
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <Text style={secondary}>Ingredients without a supplier yet will get this supplier as their primary.</Text>
            <Input
              variant="search"
              aria-label="Search ingredients"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch("")}
              isFullWidth
            />
            <FormControl isInvalid={!!error} errorMessage={error}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--mp-spacing-2)",
                  maxHeight: "var(--mp-sizes-65)",
                  overflowY: "auto",
                }}
              >
                {visible.length === 0 ? (
                  <Text style={secondary}>
                    {options.length === 0 ? "All ingredients are already linked." : "No ingredients found."}
                  </Text>
                ) : (
                  visible.map((o) => (
                    <Checkbox
                      key={o.id}
                      label={o.name}
                      description={o.categoryName ?? undefined}
                      checked={picked.has(o.id)}
                      onChange={() => toggle(o.id)}
                    />
                  ))
                )}
              </div>
            </FormControl>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button onClick={submit} isLoading={pending}>
              {picked.size === 0 ? "Add ingredients" : `Add ${picked.size} ingredient${picked.size === 1 ? "" : "s"}`}
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
