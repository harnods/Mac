"use client";

import { FilterBar, UrlSearchInput } from "@/pixel";

/** Units list filter bar: search only, synced to ?q=. */
export function UnitsFilter() {
  return <FilterBar right={<UrlSearchInput label="Search units" />} />;
}
