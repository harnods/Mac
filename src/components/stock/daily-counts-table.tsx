"use client";

import { deleteDailyStockCount } from "@/app/actions/daily-stock";
import type { ColumnDef } from "@/hooks/use-column-visibility";
import { CountListTable } from "@/components/stock/counts-table";
import type { CountStatus } from "@/components/stock/stock-ui";
import type { Updater } from "@/lib/supabase/types";

export const DAILY_COUNT_COLUMNS: ColumnDef[] = [
  { key: "status", label: "Status" },
  { key: "items", label: "# Items" },
  { key: "created", label: "Created" },
  { key: "start", label: "Start time", defaultHidden: true },
  { key: "end", label: "End time", defaultHidden: true },
];

export type DailyCountRecord = {
  number: number;
  id: string;
  count_date: string;
  status: CountStatus;
  note: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  creator: Updater | null;
  daily_stock_count_items: { id: string }[];
};

export function DailyCountsTable({
  list,
  canContinue,
  canDelete,
}: {
  list: DailyCountRecord[];
  canContinue: boolean;
  canDelete: boolean;
}) {
  return (
    <CountListTable
      config={{
        tableId: "daily-counts",
        columns: DAILY_COUNT_COLUMNS,
        basePath: "/stock/daily-counts",
        dateLabel: "Count date",
        noun: "daily stock count",
        remove: deleteDailyStockCount,
      }}
      canContinue={canContinue}
      canDelete={canDelete}
      rows={list.map(({ daily_stock_count_items, ...c }) => ({ ...c, itemCount: daily_stock_count_items.length }))}
    />
  );
}
