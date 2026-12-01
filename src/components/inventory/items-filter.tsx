"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition, useState } from "react";
import { Autocomplete, Input } from "@/components/pixel";
import { ColumnsMenu } from "@/components/ui/columns-menu";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { getItemColumns, type ItemColumnFlags } from "@/lib/item-columns";
import type { Category } from "@/lib/supabase/types";
import type { ItemTypeSlug } from "@/lib/item-types";

/**
 * Filter bar for the item lists (docs: ErpFilterBar.md). Left: the Category
 * quick filter — placeholder is the filter name, real values only, clearable
 * back to show-all. Right: column settings and the search field. State lives in
 * the URL (?q=, ?cat=) so the server page filters, as before.
 */
export function ItemsFilter({
  categories,
  label = "items",
  itemTypeSlug,
  columnFlags,
}: {
  categories: Pick<Category, "id" | "name">[];
  label?: string;
  itemTypeSlug: ItemTypeSlug;
  columnFlags: ItemColumnFlags;
}) {
  const columns = getItemColumns(columnFlags);
  const { isVisible, toggle } = useColumnVisibility(`items-${itemTypeSlug}`, columns);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const push = (next: Record<string, string>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === "") sp.delete(k);
      else sp.set(k, v);
    }
    sp.delete("page");
    start(() => router.replace(`${pathname}?${sp.toString()}`, { scroll: false }));
  };

  const urlQ = params.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  const [ownClear, setOwnClear] = useState(false);
  const cat = params.get("cat");

  // "Clear all filters" (or any link that drops ?q=) empties the URL from
  // outside this field; follow that change so the box doesn't keep stale text.
  // Only a change TO empty counts (while typing, the URL lags the field), and
  // not one this field caused itself (emptied, then typing again).
  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    if (urlQ !== "") setOwnClear(false);
    else if (ownClear) setOwnClear(false);
    else setQ("");
  }

  const setSearch = (value: string) => {
    setQ(value);
    if (value === "") setOwnClear(true);
    push({ q: value });
  };


  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--mp-spacing-3)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", minWidth: 0 }}>
        {categories.length > 0 && (
          <Autocomplete
            placeholder="Category"
            value={cat}
            onChange={(v) => push({ cat: v ?? "" })}
            isSearchable
            isClearable
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", minWidth: 0 }}>
        <ColumnsMenu columns={columns} isVisible={isVisible} toggle={toggle} />
        <Input
          variant="search"
          value={q}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch("")}
          aria-label={`Search ${label}`}
          style={{ minWidth: 240, maxWidth: 320 }}
        />
      </div>
    </div>
  );
}
