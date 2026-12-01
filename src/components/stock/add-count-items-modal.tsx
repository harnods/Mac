"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Spinner,
  Text,
  toast,
} from "@/pixel";
import { ErrorCaption, ITEM_TYPE_LABEL } from "@/components/stock/stock-ui";

export type AddableItem = { id: string; name: string; brand: string | null; type: string; unit: string };

type LoadResult = { ok: true; items: AddableItem[] } | { ok: false; error: string };
type AddResult<T> = { ok: true; items: T[] } | { ok: false; error: string };

/**
 * "Add items to this count" (stock counts and daily counts): a Pixel Modal that
 * loads the item options the first time it opens, lists the ones not in the
 * count yet as checkboxes, and adds the checked ones.
 */
export function AddCountItemsModal<T>({
  open,
  onOpenChange,
  existingItemIds,
  load,
  add,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingItemIds: string[];
  load: () => Promise<LoadResult>;
  add: (itemIds: string[]) => Promise<AddResult<T>>;
  onAdded: (items: T[]) => void;
}) {
  const [loading, startLoad] = useTransition();
  const [saving, startSave] = useTransition();
  const [options, setOptions] = useState<AddableItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  // Item options are fetched lazily the first time the modal is opened.
  useEffect(() => {
    if (!open || options != null) return;
    startLoad(async () => {
      const res = await load();
      if (!res.ok) {
        // Loading the list failed: a system failure with no field to sit under.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      setOptions(res.items);
    });
  }, [open, options, load]);

  function close() {
    setQuery("");
    setSelected(new Set());
    setError(null);
    setServerError(null);
    onOpenChange(false);
  }

  const alreadyIn = new Set(existingItemIds);
  const q = query.trim().toLowerCase();
  const filtered = (options ?? [])
    .filter((item) => !alreadyIn.has(item.id))
    .filter((item) => !q || item.name.toLowerCase().includes(q));

  function toggle(id: string) {
    setError(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function submit() {
    if (selected.size === 0) {
      setError("You must select at least one item");
      return;
    }
    setServerError(null);
    startSave(async () => {
      const res = await add([...selected]);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(`${res.items.length} item${res.items.length !== 1 ? "s" : ""} added to this count`);
      onAdded(res.items);
      close();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          Add items to this count
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <Input
              variant="search"
              aria-label="Search items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery("")}
              isFullWidth
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "var(--mp-spacing-3)",
                maxHeight: "var(--mp-sizes-65)",
                overflowY: "auto",
              }}
            >
              {loading && options == null ? (
                <Spinner label="Loading items" />
              ) : filtered.length === 0 ? (
                <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                  No items available to add.
                </Text>
              ) : (
                filtered.map((item) => (
                  <Checkbox
                    key={item.id}
                    checked={selected.has(item.id)}
                    onChange={() => toggle(item.id)}
                    label={item.name}
                    description={[item.brand, `${ITEM_TYPE_LABEL[item.type] ?? item.type} · ${item.unit}`]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                ))
              )}
            </div>
            <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
              {selected.size} selected
            </Text>
            {error && <ErrorCaption>{error}</ErrorCaption>}
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="button" onClick={submit} isLoading={saving}>
              Add items
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
