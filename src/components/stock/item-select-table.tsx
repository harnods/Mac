"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  Autocomplete,
  Checkbox,
  FilterBar,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TableSelectLead,
  useTableSort,
} from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { formatDateTime } from "@/lib/format";
import { ITEM_TYPE_LABEL, Muted, SubLine } from "@/components/stock/stock-ui";

export type SelectableItem = {
  id: string;
  name: string;
  brand: string | null;
  unit: string;
  type: string;
  on_hand: number;
  category_id: string | null;
  categories: { id: string; name: string } | null;
  last_counted_at?: string | null;
};

const UNCATEGORIZED = "__uncategorized__";

/**
 * "Items to count" for the new-count forms: Category and Type quick filters,
 * search, and a Pixel Table with a leading checkbox column (select-all acts on
 * the filtered rows). Selection is owned by the form.
 */
export function ItemSelectTable({
  items,
  categories,
  typeOptions,
  selected,
  onChange,
  showLastCounted = false,
  toolbar,
}: {
  items: SelectableItem[];
  categories: { id: string; name: string }[];
  typeOptions: { value: string; label: string }[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  showLastCounted?: boolean;
  /** Extra controls at the right of the filter bar (e.g. Refresh data). */
  toolbar?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [itemType, setItemType] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery = !q || item.name.toLowerCase().includes(q);
      const matchesType = !itemType || item.type === itemType;
      const matchesCategory =
        !category || (category === UNCATEGORIZED ? item.category_id == null : item.category_id === category);
      return matchesQuery && matchesType && matchesCategory;
    });
  }, [category, items, itemType, query]);

  const { rows: sortedItems, sortHead } = useTableSort(filteredItems, {
    item: { type: "text", value: (item) => item.name },
    type: { type: "text", value: (item) => ITEM_TYPE_LABEL[item.type] ?? item.type },
    category: { type: "text", value: (item) => item.categories?.name },
    onHand: { type: "number", value: (item) => Number(item.on_hand) },
    lastCounted: { type: "date", value: (item) => item.last_counted_at },
  });

  const allFilteredSelected = filteredItems.length > 0 && filteredItems.every((item) => selected.has(item.id));
  const someFilteredSelected = filteredItems.some((item) => selected.has(item.id));

  function toggleItem(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  }

  function toggleFiltered() {
    const next = new Set(selected);
    if (allFilteredSelected) filteredItems.forEach((item) => next.delete(item.id));
    else filteredItems.forEach((item) => next.add(item.id));
    onChange(next);
  }

  const colCount = showLastCounted ? 6 : 5;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
      <FilterBar
        left={
          <>
            <Autocomplete
              aria-label="Category"
              placeholder="Category"
              value={category}
              onChange={setCategory}
              isClearable
              isFullWidth={false}
              options={[
                { value: UNCATEGORIZED, label: "Uncategorized" },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Autocomplete
              aria-label="Type"
              placeholder="Type"
              value={itemType}
              onChange={setItemType}
              isSearchable={false}
              isClearable
              isFullWidth={false}
              options={typeOptions}
            />
          </>
        }
        right={
          <>
            {toolbar}
            <Input
              variant="search"
              aria-label="Search items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery("")}
            />
          </>
        }
      />

      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell>
              <TableSelectLead
                control={
                  <Checkbox
                    aria-label="Select visible items"
                    checked={allFilteredSelected}
                    isIndeterminate={!allFilteredSelected && someFilteredSelected}
                    onChange={toggleFiltered}
                  />
                }
              >
                {sortHead("item", "Item")}
              </TableSelectLead>
            </TableHeaderCell>
            <TableHeaderCell>{sortHead("type", "Type")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("category", "Category")}</TableHeaderCell>
            <TableHeaderCell align="right">{sortHead("onHand", "Current on hand")}</TableHeaderCell>
            <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
            {showLastCounted && <TableHeaderCell>{sortHead("lastCounted", "Last counted")}</TableHeaderCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {sortedItems.map((item) => (
            <TableRow key={item.id} selected={selected.has(item.id)}>
              <TableCell>
                <TableSelectLead
                  align="top"
                  control={
                    <Checkbox
                      aria-label={`Select ${item.name}`}
                      checked={selected.has(item.id)}
                      onChange={() => toggleItem(item.id)}
                    />
                  }
                >
                  <span style={{ display: "block" }}>{item.name}</span>
                  {item.brand && <SubLine>{item.brand}</SubLine>}
                </TableSelectLead>
              </TableCell>
              <TableCell>{ITEM_TYPE_LABEL[item.type] ?? item.type}</TableCell>
              <TableCell>{item.categories?.name ?? <Muted>Uncategorized</Muted>}</TableCell>
              <TableCell align="right" className="pxl-datatable__td--nowrap">
                <Qty value={Number(item.on_hand)} unit={item.unit} bare />
              </TableCell>
              <TableCell className="pxl-datatable__unit">{item.unit}</TableCell>
              {showLastCounted && (
                <TableCell className="pxl-datatable__td--nowrap">
                  {item.last_counted_at ? formatDateTime(item.last_counted_at) : <Muted>Never counted</Muted>}
                </TableCell>
              )}
            </TableRow>
          ))}
          {filteredItems.length === 0 && (
            <TableRow>
              <TableCell colSpan={colCount}>
                <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                  No items match your filters.
                </Text>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
