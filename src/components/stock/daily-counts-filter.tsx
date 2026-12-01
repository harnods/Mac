"use client";

import { CountListFilter } from "@/components/stock/counts-filter";
import { DAILY_COUNT_COLUMNS } from "@/components/stock/daily-counts-table";

export function DailyCountsFilter() {
  return (
    <CountListFilter
      tableId="daily-counts"
      columns={DAILY_COUNT_COLUMNS}
      searchLabel="Search daily stock counts by note"
    />
  );
}
