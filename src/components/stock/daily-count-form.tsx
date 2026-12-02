"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  ComboboxTrigger,
  DeleteConfirmModal,
  EmptyState,
  FormActions,
  FormControl,
  FormLayout,
  FormSection,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Popover,
  PopoverListItem,
  Text,
  Textarea,
  Tooltip,
  toast,
} from "@/pixel";
import { ChevronDown, Trash2 } from "@/pixel/icons";
import {
  createDailyStockCount,
  deleteDailyCountTemplate,
  saveDailyCountTemplate,
  type DailyCountCategoryOption,
  type DailyCountItemOption,
  type DailyCountTemplate,
} from "@/app/actions/daily-stock";
import { ItemSelectTable } from "@/components/stock/item-select-table";
import { ErrorCaption } from "@/components/stock/stock-ui";

const TYPE_OPTIONS = [
  { value: "ingredient", label: "Ingredients" },
  { value: "prep_item", label: "Prep items" },
];

const NOTE_MAX = 500;
const TEMPLATE_NAME_MAX = 80;

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

/** New daily stock count: date, note, an optional item template, and the items to count. */
export function DailyCountForm({
  items,
  categories,
  templates: initialTemplates,
  canManageTemplates,
}: {
  items: DailyCountItemOption[];
  categories: DailyCountCategoryOption[];
  templates: DailyCountTemplate[];
  /** Save / delete item templates (Edit). */
  canManageTemplates: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [templates, setTemplates] = useState(initialTemplates);
  const [countDate, setCountDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const selectedItems = items.filter((item) => selected.has(item.id));
  const selectedCount = selectedItems.length;

  function applyTemplate(template: DailyCountTemplate) {
    const known = new Set(items.map((item) => item.id));
    const usable = template.item_ids.filter((id) => known.has(id));
    setSelected(new Set(usable));
    setItemsError(null);
    setTemplateError(null);

    const missing = template.item_ids.length - usable.length;
    toast.success(
      missing > 0
        ? `${usable.length} items loaded — ${missing} no longer available`
        : `${usable.length} items loaded from "${template.name}"`,
    );
  }

  async function removeTemplate(template: DailyCountTemplate): Promise<boolean> {
    const res = await deleteDailyCountTemplate(template.id);
    if (!res.ok) {
      setServerError(res.error);
      return false;
    }
    setTemplates((prev) => prev.filter((t) => t.id !== template.id));
    toast.success(`Template "${template.name}" deleted`);
    return true;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    if (selectedCount === 0) {
      setItemsError("You must select at least one item to count");
      return;
    }

    start(async () => {
      const res = await createDailyStockCount({
        count_date: countDate,
        note: note.trim() || undefined,
        items: selectedItems.map((item) => ({ item_id: item.id })),
      });

      if (!res.ok) {
        setServerError(res.error);
        return;
      }

      toast.success("Daily stock count created");
      router.push(`/stock/daily-counts/${res.id}`);
      router.refresh();
    });
  }

  return (
    <FormLayout onSubmit={submit} isFullWidth>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <div style={{ maxWidth: "var(--form-max-width)" }}>
        <FormSection title="Details">
          <FormControl
            label="Count date"
            htmlFor="count-date"
            isRequired
            helpText="Record the day's sales first, then create the count. Opening is each item's on hand right now with this date's sales added back, and the Sold column subtracts them again."
          >
            <Input id="count-date" type="date" value={countDate} onChange={(e) => setCountDate(e.target.value)} isFullWidth />
          </FormControl>
          <FormControl label="Note" htmlFor="count-note" maxLength={NOTE_MAX} valueLength={note.length}>
            <Textarea
              id="count-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={NOTE_MAX}
              isFullWidth
            />
          </FormControl>
          <FormControl
            label="Item template"
            helpText="Load a saved item set instead of picking items by hand every day."
            isInvalid={!!templateError}
            errorMessage={templateError}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
              <TemplatePicker
                templates={templates}
                onPick={applyTemplate}
                onDelete={canManageTemplates ? removeTemplate : undefined}
              />
              {canManageTemplates && (
                <SaveTemplateButton
                  selectedIds={selectedItems.map((item) => item.id)}
                  templates={templates}
                  onNothingSelected={() => setTemplateError("You must select the items to save first")}
                  onSaved={(template) => {
                    setTemplateError(null);
                    setTemplates((prev) => {
                      const rest = prev.filter((t) => t.id !== template.id);
                      return [...rest, template].sort((a, b) => a.name.localeCompare(b.name));
                    });
                  }}
                />
              )}
            </div>
          </FormControl>
        </FormSection>
      </div>

      <FormSection title="Items to count">
        <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
          {selectedCount} selected
        </Text>
        {items.length === 0 ? (
          <EmptyState inline title="No ingredients or prep items" description="Ingredients and prep items will appear here." />
        ) : (
          <ItemSelectTable
            items={items}
            categories={categories}
            typeOptions={TYPE_OPTIONS}
            selected={selected}
            onChange={(next) => {
              setSelected(next);
              setItemsError(null);
              setTemplateError(null);
            }}
          />
        )}
        {itemsError && <ErrorCaption>{itemsError}</ErrorCaption>}
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          Save
        </Button>
      </FormActions>
    </FormLayout>
  );
}

/**
 * "Load template": a combobox field whose menu lists the saved templates (a
 * search field when there are many); each row loads on click and has its own
 * delete button, which asks first.
 */
function TemplatePicker({
  templates,
  onPick,
  onDelete,
}: {
  templates: DailyCountTemplate[];
  onPick: (template: DailyCountTemplate) => void;
  /** Omitted when the role can't delete templates. */
  onDelete?: (template: DailyCountTemplate) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [toDelete, setToDelete] = useState<DailyCountTemplate | null>(null);
  const [deleting, startDelete] = useTransition();

  const q = query.trim().toLowerCase();
  const shown = q ? templates.filter((t) => t.name.toLowerCase().includes(q)) : templates;

  return (
    <>
      <Popover
        isOpen={open}
        onClose={() => setOpen(false)}
        minWidth={288}
        trigger={
          <ComboboxTrigger
            aria-label="Load template"
            aria-expanded={open}
            onClick={() => {
              setQuery("");
              setOpen((o) => !o);
            }}
            style={{ width: "var(--mp-sizes-56)", justifyContent: "space-between" }}
          >
            <span style={{ color: "var(--mp-colors-text-placeholder)" }}>
              {templates.length === 0 ? "No templates yet" : "Load template"}
            </span>
            <ChevronDown size={16} aria-hidden="true" />
          </ComboboxTrigger>
        }
      >
        <div
          style={{
            alignSelf: "stretch",
            display: "flex",
            flexDirection: "column",
            gap: "var(--mp-spacing-1)",
            padding: "0 var(--mp-spacing-3)",
          }}
        >
          <Input
            variant="search"
            aria-label="Search templates"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
            autoFocus
            isFullWidth
          />
          {shown.length === 0 ? (
            <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
              No templates found
            </Text>
          ) : (
            shown.map((template) => (
              <div key={template.id} style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <PopoverListItem
                    onClick={() => {
                      onPick(template);
                      setOpen(false);
                    }}
                  >
                    <span style={{ display: "block" }}>{template.name}</span>
                    <Text as="span" size="body-small" style={{ display: "block", color: "var(--mp-colors-text-secondary)" }}>
                      {template.item_ids.length} item{template.item_ids.length !== 1 ? "s" : ""}
                    </Text>
                  </PopoverListItem>
                </div>
                {onDelete && (
                  <Tooltip content="Delete template">
                    <Button
                      type="button"
                      variant="ghost"
                      iconOnly
                      aria-label={`Delete ${template.name}`}
                      onClick={() => {
                        setOpen(false);
                        setToDelete(template);
                      }}
                    >
                      <Icon size="sm">
                        <Trash2 />
                      </Icon>
                    </Button>
                  </Tooltip>
                )}
              </div>
            ))
          )}
        </div>
      </Popover>
      <DeleteConfirmModal
        isOpen={toDelete != null}
        onClose={() => setToDelete(null)}
        object="template"
        description={toDelete ? `Deleted template "${toDelete.name}" cannot be restored.` : undefined}
        isLoading={deleting}
        onConfirm={() => {
          if (!toDelete || !onDelete) return;
          startDelete(async () => {
            await onDelete(toDelete);
            setToDelete(null);
          });
        }}
      />
    </>
  );
}

function SaveTemplateButton({
  selectedIds,
  templates,
  onSaved,
  onNothingSelected,
}: {
  selectedIds: string[];
  templates: DailyCountTemplate[];
  onSaved: (template: DailyCountTemplate) => void;
  onNothingSelected: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  const trimmed = name.trim();
  const overwriting = templates.find((t) => t.name.toLowerCase() === trimmed.toLowerCase());

  function openModal() {
    if (selectedIds.length === 0) {
      onNothingSelected();
      return;
    }
    setNameError(null);
    setServerError(null);
    setOpen(true);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (trimmed === "") {
      setNameError("You must fill in template name");
      return;
    }
    start(async () => {
      const res = await saveDailyCountTemplate({
        name: trimmed,
        items: selectedIds.map((item_id) => ({ item_id })),
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      onSaved(res.template);
      toast.success(`Template "${res.template.name}" saved`);
      setName("");
      setOpen(false);
    });
  }

  return (
    <>
      <Button type="button" variant="secondary" onClick={openModal}>
        Save as template
      </Button>

      <Modal isOpen={open} onClose={() => setOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Save as template
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={submit} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {serverError && <Banner variant="danger">{serverError}</Banner>}
                <Text as="p" size="body">
                  {selectedIds.length} selected item{selectedIds.length !== 1 ? "s" : ""} will be saved under this name.
                </Text>
                <FormControl
                  label="Template name"
                  htmlFor="template-name"
                  isRequired
                  maxLength={TEMPLATE_NAME_MAX}
                  valueLength={name.length}
                  isInvalid={!!nameError}
                  errorMessage={nameError}
                  helpText={
                    overwriting
                      ? `A template named "${overwriting.name}" already exists — saving replaces its items.`
                      : undefined
                  }
                >
                  <Input
                    id="template-name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setNameError(null);
                    }}
                    maxLength={TEMPLATE_NAME_MAX}
                    isInvalid={!!nameError}
                    isFullWidth
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={saving}>
                  {overwriting ? "Replace template" : "Save template"}
                </Button>
              </ButtonGroup>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </>
  );
}
