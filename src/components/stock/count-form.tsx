"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button, EmptyState, FormActions, FormLayout, FormSection, Text, toast } from "@/pixel";
import {
  createStockCount,
  getStockCountOptions,
  type StockCountCategoryOption,
  type StockCountItemOption,
} from "@/app/actions/stock";
import { ItemSelectTable } from "@/components/stock/item-select-table";
import { ErrorCaption } from "@/components/stock/stock-ui";

const TYPE_OPTIONS = [
  { value: "ingredient", label: "Ingredients" },
  { value: "supply", label: "Assets" },
  { value: "prep_item", label: "Prep items" },
];

/** New cycle count: pick the items to count, then create the count task. */
export function CountForm({
  items,
  categories,
}: {
  items: StockCountItemOption[];
  categories: StockCountCategoryOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [refreshing, startRefresh] = useTransition();
  const [currentItems, setCurrentItems] = useState(items);
  const [currentCategories, setCurrentCategories] = useState(categories);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const selectedItems = currentItems.filter((item) => selected.has(item.id));
  const selectedCount = selectedItems.length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    if (selectedCount === 0) {
      setItemsError("You must select at least one item to count");
      return;
    }

    start(async () => {
      const res = await createStockCount({
        items: selectedItems.map((item) => ({ item_id: item.id })),
      });

      if (!res.ok) {
        setServerError(res.error);
        return;
      }

      toast.success("Cycle count task created");
      router.push(`/stock/counts/${res.id}`);
      router.refresh();
    });
  }

  function refreshData() {
    startRefresh(async () => {
      const res = await getStockCountOptions();
      if (!res.ok) {
        setServerError(res.error);
        return;
      }

      setCurrentItems(res.items);
      setCurrentCategories(res.categories);
      toast.success("Item list refreshed");
    });
  }

  return (
    <FormLayout onSubmit={submit} isFullWidth>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Items to count">
        <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
          {selectedCount} selected
        </Text>
        {currentItems.length === 0 ? (
          <EmptyState inline title="No active stock items" description="Active ingredients, assets and prep items will appear here." />
        ) : (
          <ItemSelectTable
            items={currentItems}
            categories={currentCategories}
            typeOptions={TYPE_OPTIONS}
            selected={selected}
            onChange={(next) => {
              setSelected(next);
              setItemsError(null);
            }}
            showLastCounted
            toolbar={
              <Button type="button" variant="secondary" onClick={refreshData} isLoading={refreshing}>
                Refresh data
              </Button>
            }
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
