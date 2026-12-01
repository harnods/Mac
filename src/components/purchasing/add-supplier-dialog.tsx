"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import {
  Autocomplete,
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Toggle,
} from "@/components/pixel";
import { addItemSuppliers } from "@/app/actions/item-suppliers";

export type SupplierOption = { id: string; name: string };

/**
 * Link one supplier to one or more ingredients. Used from the ingredient list
 * (row menu + bulk) and the ingredient detail "Suppliers" tab.
 * Adding never removes existing suppliers; the first supplier of an ingredient
 * becomes its primary automatically.
 */
export function AddSupplierDialog({
  open,
  onOpenChange,
  itemIds,
  suppliers,
  excludeSupplierIds = [],
  allowPrimary = false,
  title,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemIds: string[];
  suppliers: SupplierOption[];
  /** Suppliers already linked (single-item context) — hidden from the picker. */
  excludeSupplierIds?: string[];
  /** Show the "Set as primary" toggle (single-item contexts only). */
  allowPrimary?: boolean;
  title?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [makePrimary, setMakePrimary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const options = suppliers.filter((s) => !excludeSupplierIds.includes(s.id));
  const selected = options.find((s) => s.id === supplierId) ?? null;

  function close() {
    setSupplierId(null);
    setMakePrimary(false);
    setError(null);
    setServerError(null);
    onOpenChange(false);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!supplierId) {
      setError("Choose a supplier.");
      return;
    }
    start(async () => {
      const res = await addItemSuppliers({
        itemIds,
        supplierIds: [supplierId],
        makePrimary: allowPrimary && makePrimary,
      });
      if (!res.ok) { setServerError(res.error); return; }
      const name = selected?.name ?? "Supplier";
      if (itemIds.length > 1) {
        const skipped = itemIds.length - (res.added ?? 0);
        toast.success(
          `${name} added to ${res.added ?? 0} ingredient${res.added === 1 ? "" : "s"}` +
            (skipped > 0 ? ` (${skipped} already linked)` : ""),
        );
      } else {
        toast.success(`${name} added`);
      }
      close();
      onDone?.();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          {title ?? "Add supplier"}
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={submit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl label="Supplier" isInvalid={!!error} errorMessage={error}>
                <Autocomplete
                  placeholder="Supplier"
                  value={supplierId}
                  onChange={(v) => {
                    setSupplierId(v);
                    setError(null);
                  }}
                  isSearchable
                  isFullWidth
                  isInvalid={!!error}
                  emptyText={
                    suppliers.length === 0
                      ? "No suppliers yet. Add one in Purchasing > Suppliers."
                      : "No suppliers found"
                  }
                  options={options.map((s) => ({ value: s.id, label: s.name }))}
                />
              </FormControl>
              {allowPrimary && (
                <Toggle
                  label="Set as primary supplier"
                  checked={makePrimary}
                  onChange={(e) => setMakePrimary(e.target.checked)}
                />
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={pending}>
                Add supplier
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
