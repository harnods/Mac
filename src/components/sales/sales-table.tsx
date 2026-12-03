"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { SalesEntryRow } from "@/components/sales/sales-entry-row";
import type { Updater } from "@/lib/supabase/types";

export const SALES_COLUMNS: ColumnDef[] = [
  { key: "date", label: "Date" },
  { key: "products", label: "Products" },
  { key: "netSales", label: "Net sales" },
  { key: "recordedBy", label: "Recorded by" },
];

type SalesEntry = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  entry_date: string;
  net_sales: number;
  created_at: string;
  creator: Updater | null;
  sales_entry_items: { id: string }[];
};

export function SalesTable({ list, canDelete }: { list: SalesEntry[]; canDelete: boolean }) {
  const { isVisible } = useColumnVisibility("sales", SALES_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Number</TableHeaderCell>
          {isVisible("date") && <TableHeaderCell>Date</TableHeaderCell>}
          {isVisible("products") && <TableHeaderCell align="right">Products</TableHeaderCell>}
          {/* The entry's total amount (owner): notes stay on the detail page. */}
          {isVisible("netSales") && <TableHeaderCell align="right">Net sales</TableHeaderCell>}
          {isVisible("recordedBy") && <TableHeaderCell>Recorded by</TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((entry) => (
          <SalesEntryRow
            key={entry.id}
            id={entry.id}
            number={entry.number}
            entryDate={entry.entry_date}
            itemCount={entry.sales_entry_items.length}
            netSales={entry.net_sales}
            creator={entry.creator}
            createdAt={entry.created_at}
            canDelete={canDelete}
            showDate={isVisible("date")}
            showProducts={isVisible("products")}
            showNetSales={isVisible("netSales")}
            showRecordedBy={isVisible("recordedBy")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
