"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  Autocomplete,
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Radio,
  toast,
} from "@/pixel";
import { createItem } from "@/app/actions/inventory";
import type { Item } from "@/lib/supabase/types";

type CreatedItem = Pick<Item, "id" | "name" | "unit" | "type">;
type ItemType = "ingredient" | "supply" | "prep_item";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialName: string;
  /** Which types are selectable. Single entry = locked. */
  allowedTypes: ItemType[];
  units: string[];
  onCreated: (item: CreatedItem) => void;
};

const TYPE_LABELS: Record<string, string> = {
  ingredient: "Ingredient",
  supply: "Asset",
  prep_item: "Prep item",
};

/** Create an item from a recipe's ingredient picker without leaving the form. */
export function QuickCreateItemDialog(props: Props) {
  // Remount the body each time it opens so the fields start from the typed name.
  return (
    <Modal isOpen={props.open} onClose={() => props.onOpenChange(false)} size="md">
      {props.open && <QuickCreateBody {...props} />}
    </Modal>
  );
}

function QuickCreateBody({ onOpenChange, initialName, allowedTypes, units, onCreated }: Props) {
  const [pending, start] = useTransition();
  const [name, setName] = useState(initialName);
  const [type, setType] = useState<ItemType>(allowedTypes[0]);
  const [unit, setUnit] = useState<string | null>(units[0] ?? "pcs");
  const [errors, setErrors] = useState<{ name?: string; unit?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Enter a name.";
    if (!unit) next.unit = "Choose a unit.";
    setErrors(next);
    if (next.name || next.unit) return;

    start(async () => {
      const res = await createItem({ name: name.trim(), category_id: null, unit: unit!, type });
      if (!res.ok) { setServerError(res.error); return; }
      onCreated({ id: res.id!, name: name.trim(), unit: unit!, type });
      toast.success(`${name.trim()} created`);
      onOpenChange(false);
    });
  }

  return (
    <ModalContent>
      <ModalHeader>
        New item
        <ModalCloseButton />
      </ModalHeader>
      <form onSubmit={handleSubmit} noValidate>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <FormControl label="Name" htmlFor="qc-name" isRequired isInvalid={!!errors.name} errorMessage={errors.name}>
              <Input
                id="qc-name"
                isFullWidth
                autoFocus
                isInvalid={!!errors.name}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormControl>

            {/* Type — only when more than one type is allowed */}
            {allowedTypes.length > 1 && (
              <FormControl label="Type">
                <div style={{ display: "flex", gap: "var(--mp-spacing-5)", flexWrap: "wrap" }}>
                  {allowedTypes.map((t) => (
                    <Radio
                      key={t}
                      name="item-type"
                      value={t}
                      checked={type === t}
                      onChange={() => setType(t)}
                      label={TYPE_LABELS[t]}
                    />
                  ))}
                </div>
              </FormControl>
            )}

            <FormControl
              label="Unit"
              isRequired
              isInvalid={!!errors.unit}
              errorMessage={errors.unit}
              helpText="Category and other details can be set later from the inventory page."
            >
              <Autocomplete
                aria-label="Unit"
                isFullWidth
                isInvalid={!!errors.unit}
                value={unit}
                onChange={setUnit}
                options={units.map((u) => ({ value: u, label: u }))}
                emptyText="No units found"
              />
            </FormControl>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={pending}>
              Save
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </form>
    </ModalContent>
  );
}
