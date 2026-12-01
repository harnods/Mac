"use client";

import { FilterBar, UrlSearchInput } from "@/pixel";

/** Locations list filter bar: search only, synced to ?q=. */
export function LocationsFilter() {
  return <FilterBar right={<UrlSearchInput label="Search locations" />} />;
}
