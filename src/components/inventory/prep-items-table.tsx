"use client";

import { useRouter } from "next/navigation";
import {
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TextLink,
  UrlSortHead,
} from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { getItemColumns } from "@/lib/item-columns";
import { ITEM_TYPE_CONFIG } from "@/lib/item-types";
import { Qty } from "@/components/shared/qty";
import { formatDate, updaterName } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";

type PrepItemRow = {
  id: string;
  name: string;
  unit: string;
  on_hand: number;
  reserved: number;
  updated_at: string;
  updater: Updater | null;
};

const COLUMN_FLAGS = {
  showCategory: ITEM_TYPE_CONFIG["prep-items"].hasCategories,
  stockMode: ITEM_TYPE_CONFIG["prep-items"].stockMode,
  showCost: ITEM_TYPE_CONFIG["prep-items"].showCost,
  showSellable: ITEM_TYPE_CONFIG["prep-items"].showSellable,
  showDefaultCost: ITEM_TYPE_CONFIG["prep-items"].showDefaultCost,
};

/** The prep item list: the whole row opens the item; ⋯ menu per row. */
export function PrepItemsTable({ list, canEdit = false }: { list: PrepItemRow[]; canEdit?: boolean }) {
  const router = useRouter();
  const columns = getItemColumns(COLUMN_FLAGS);
  const { isVisible } = useColumnVisibility("items-prep-items", columns);

  return (
    <Table packed="beforeLast">
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="name" type="text">Name</UrlSortHead></TableHeaderCell>
          {isVisible("available") && <TableHeaderCell align="right">Available</TableHeaderCell>}
          {isVisible("available") && <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>}
          {isVisible("lastUpdated") && <TableHeaderCell><UrlSortHead colKey="updated_at" type="date">Last updated</UrlSortHead></TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((item) => {
          const available = Number(item.on_hand) - Number(item.reserved);
          const href = `/inventory/prep-items/${item.id}`;
          return (
            <TableRow key={item.id} interactive onClick={() => router.push(href)}>
              <TableCell>
                <TextLink
                  href={href}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    router.push(href);
                  }}
                >
                  {item.name}
                </TextLink>
              </TableCell>
              {isVisible("available") && (
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  <Qty value={available} unit={item.unit} bare />
                </TableCell>
              )}
              {isVisible("available") && <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{item.unit}</TableCell>}
              {isVisible("lastUpdated") && (
                <TableCell className="pxl-datatable__td--nowrap">
                  <Text as="span">{formatDate(item.updated_at)}</Text>
                  <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                    {updaterName(item.updater)}
                  </Text>
                </TableCell>
              )}
              <TableCell align="right">
                <RowActions
                  label={`Actions for ${item.name}`}
                  groups={[
                    [
                      { label: "View details", href },
                      { label: "Edit", href: `${href}/edit`, hidden: !canEdit },
                    ],
                  ]}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
