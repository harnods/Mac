"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { SalesEntryRow } from "@/components/sales/sales-entry-row";
import type { Updater } from "@/lib/supabase/types";

export const SALES_COLUMNS: ColumnDef[] = [
  { key: "date", label: "Date" },
  { key: "products", label: "Products sold" },
  { key: "qtySold", label: "Qty sold" },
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
  sales_entry_items: { id: string; qty: number }[];
};

export function SalesTable({ list, canDelete }: { list: SalesEntry[]; canDelete: boolean }) {
  const { isVisible } = useColumnVisibility("sales", SALES_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="number" type="number">Number</UrlSortHead></TableHeaderCell>
          {isVisible("date") && <TableHeaderCell><UrlSortHead colKey="entry_date" type="date">Date</UrlSortHead></TableHeaderCell>}
          {/* How many products, and how many sold in all (1 product, 10 sold). */}
          {isVisible("products") && <TableHeaderCell align="right">Products sold</TableHeaderCell>}
          {isVisible("qtySold") && <TableHeaderCell align="right">Qty sold</TableHeaderCell>}
          {/* The entry's total amount (owner): notes stay on the detail page. */}
          {isVisible("netSales") && <TableHeaderCell align="right"><UrlSortHead colKey="net_sales" type="number">Net sales</UrlSortHead></TableHeaderCell>}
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
            qtySold={entry.sales_entry_items.reduce((sum, i) => sum + Number(i.qty), 0)}
            netSales={entry.net_sales}
            creator={entry.creator}
            createdAt={entry.created_at}
            canDelete={canDelete}
            showDate={isVisible("date")}
            showProducts={isVisible("products")}
            showNetSales={isVisible("netSales")}
            showQtySold={isVisible("qtySold")}
            showRecordedBy={isVisible("recordedBy")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
