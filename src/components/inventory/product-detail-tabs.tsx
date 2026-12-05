"use client";

import { useState, type ReactNode } from "react";
import {
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  TextLink,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { Stat } from "@/components/shared/stat";
import { formatDate, formatDateTime, formatNo, formatRp } from "@/lib/format";

export type ProductSaleRow = { entryId: string; entryNumber: number; date: string; shift: string | null; qty: number; unit: string };

export type ItemLogRow = {
  id: string;
  action: "created" | "updated" | "deleted" | "restored";
  /** { field: [old, new] } */
  changes: Record<string, [unknown, unknown]>;
  actorName: string | null;
  createdAt: string;
};

type Tab = "sales" | "variants" | "recipe" | "set" | "changelog";

export type VariantTable = {
  /** Column headers: the attribute names (Serving, Size). */
  attributes: string[];
  productId: string;
  /** Whether the viewer may add a variant's own recipe. */
  canAddRecipe: boolean;
  /** recipe: the variant's own recipe; null uses the product's recipe. */
  rows: { id: string; values: string[]; price: number; isActive: boolean; recipe: { id: string; name: string } | null }[];
};

/**
 * Below a product's info: its Sales (from the sales entries) and its Recipe,
 * plus Included products for a set.
 */
export function ProductDetailTabs({
  sales,
  variants,
  recipeSlot,
  setSlot,
  logs,
  names,
  today,
}: {
  sales: ProductSaleRow[];
  /** Only when the product has variants. */
  variants?: VariantTable;
  recipeSlot: ReactNode;
  /** Only for a set product. */
  setSlot?: ReactNode;
  logs: ItemLogRow[];
  /** Category / station names by id (and station names by code), for the changelog. */
  names: Record<string, string>;
  today: string;
}) {
  const [tab, setTab] = useState<Tab>("sales");
  const items = [
    { value: "sales", label: "Sales" },
    ...(variants?.rows.length ? [{ value: "variants", label: "Variants" }] : []),
    { value: "recipe", label: "Recipe" },
    ...(setSlot ? [{ value: "set", label: "Included products" }] : []),
    { value: "changelog", label: "Changelog" },
  ];

  return (
    // Tabs in the stage: 24px to their content (owner rule).
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
      <Tabs items={items} value={tab} onChange={(v) => setTab(v as Tab)} />
      {tab === "sales" ? (
        <ProductSales rows={sales} today={today} />
      ) : tab === "variants" ? (
        <ProductVariants table={variants!} />
      ) : tab === "recipe" ? (
        recipeSlot
      ) : tab === "set" ? (
        setSlot
      ) : (
        <ItemChangelog logs={logs} names={names} />
      )}
    </div>
  );
}

/** Each combination of the product's attributes: its price and whether it is sold. */
function ProductVariants({ table }: { table: VariantTable }) {
  const { rows: sorted, sortHead } = useTableSort(table.rows, {
    ...Object.fromEntries(
      table.attributes.map((_, i) => [`attr${i}`, { type: "text" as const, value: (v: VariantTable["rows"][number]) => v.values[i] }]),
    ),
    price: { type: "number", value: (v) => v.price },
    sold: { type: "text", value: (v) => (v.isActive ? "Yes" : "No") },
    recipe: { type: "text", value: (v) => v.recipe?.name },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);
  const secondary = { color: "var(--mp-colors-text-secondary)" };
  return (
    <div>
      <Table packed>
        <TableHead>
          <TableRow>
            {table.attributes.map((a, i) => (
              <TableHeaderCell key={a}>{sortHead(`attr${i}`, a)}</TableHeaderCell>
            ))}
            <TableHeaderCell align="right">{sortHead("price", "Price")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("sold", "Sold")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("recipe", "Recipe")}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {pageRows.map((v) => (
            <TableRow key={v.id}>
              {v.values.map((n, i) => (
                <TableCell key={i} className="pxl-datatable__td--nowrap">
                  {n}
                </TableCell>
              ))}
              <TableCell align="right" className="pxl-datatable__td--nowrap">
                {formatRp(v.price)}
              </TableCell>
              <TableCell className="pxl-datatable__td--nowrap">
                {v.isActive ? "Yes" : <span style={secondary}>No</span>}
              </TableCell>
              <TableCell className="pxl-datatable__td--nowrap">
                {v.recipe ? (
                  <TextLink href={`/recipes/${v.recipe.id}`}>{v.recipe.name}</TextLink>
                ) : table.canAddRecipe ? (
                  <TextLink href={`/recipes/new?productId=${table.productId}&variantId=${v.id}&type=product`}>
                    Add recipe
                  </TextLink>
                ) : (
                  <span style={secondary}>-</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pagination}
    </div>
  );
}

function daysAgo(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d - days);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

/** How much of the product was sold, then each sales entry it was on. */
function ProductSales({ rows, today }: { rows: ProductSaleRow[]; today: string }) {
  const { rows: sorted, sortHead } = useTableSort(rows, {
    number: { type: "number", value: (r) => r.entryNumber },
    date: { type: "date", value: (r) => r.date },
    shift: { type: "text", value: (r) => r.shift },
    qty: { type: "number", value: (r) => r.qty },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);
  if (rows.length === 0) {
    return <EmptyState inline title="No sales yet" description="Sales entries with this product will appear here." />;
  }
  const unit = rows[0].unit;
  const since = daysAgo(today, 29);
  const last30 = rows.filter((r) => r.date >= since).reduce((s, r) => s + r.qty, 0);
  const total = rows.reduce((s, r) => s + r.qty, 0);
  const fmt = (n: number) => `${n.toLocaleString("id-ID")} ${unit}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--mp-spacing-5)", maxWidth: "var(--form-max-width)" }}>
        <Stat label="Sold, last 30 days" value={fmt(last30)} />
        <Stat label="Sold, all time" value={fmt(total)} />
        <Stat label="Sales entries" value={rows.length} />
      </div>
      <div>
        <Table packed>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{sortHead("number", "Number")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("shift", "Shift")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
              <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((r, i) => (
              <TableRow key={`${r.entryId}-${i}`}>
                <TableCell className="pxl-datatable__td--nowrap">
                  <TextLink href={`/sales/${r.entryId}`}>{formatNo(r.entryNumber)}</TextLink>
                </TableCell>
                <TableCell className="pxl-datatable__td--nowrap">{formatDate(r.date)}</TableCell>
                <TableCell className="pxl-datatable__td--nowrap">{r.shift ?? "—"}</TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  {r.qty.toLocaleString("id-ID")}
                </TableCell>
                <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{unit}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {pagination}
      </div>
    </div>
  );
}

const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  sku: "SKU",
  description: "Description",
  brand: "Brand",
  category_id: "Category",
  location_id: "Location",
  unit: "Base unit",
  status: "Status",
  product_kind: "Product type",
  is_sellable: "On menu",
  sell_price: "Selling price",
  is_addon: "Add-on",
  station: "Station",
  image_url: "Photo",
  purchase_unit: "Purchase unit",
  purchase_unit_qty: "Purchase unit qty",
  default_purchase_cost: "Default purchase cost",
  default_purchase_cost_unit: "Default purchase cost unit",
};
const ACTION_LABEL: Record<ItemLogRow["action"], string> = {
  created: "Created",
  updated: "Updated",
  deleted: "Deleted",
  restored: "Restored",
};

function show(field: string, value: unknown, names: Record<string, string>): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field === "category_id" || field === "location_id") return names[String(value)] ?? "—";
  if (field === "sell_price" || field === "default_purchase_cost") return formatRp(Number(value));
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (field === "image_url") return "photo";
  if (field === "station") return names[String(value)] ?? String(value);
  if (field === "product_kind") return value === "set" ? "Set" : "À la carte";
  if (field === "status") return value === "draft" ? "Draft" : "Active";
  return String(value);
}

/** The item's changelog: who created or changed it, and what changed (field: old → new). */
export function ItemChangelog({ logs, names }: { logs: ItemLogRow[]; names: Record<string, string> }) {
  const { rows: sorted, sortHead } = useTableSort(logs, {
    date: { type: "date", value: (l) => l.createdAt },
    by: { type: "text", value: (l) => l.actorName },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);
  if (logs.length === 0) {
    return <EmptyState inline title="No changes yet" description="Changes to this item will appear here." />;
  }
  const secondary = { color: "var(--mp-colors-text-secondary)" };
  return (
    <div>
      <Table packed>
        <TableHead>
          <TableRow>
            <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("by", "By")}</TableHeaderCell>
            <TableHeaderCell>Change</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {pageRows.map((l) => {
            const fields = Object.entries(l.changes);
            return (
              <TableRow key={l.id}>
                <TableCell className="pxl-datatable__td--nowrap">{formatDateTime(l.createdAt)}</TableCell>
                <TableCell className="pxl-datatable__td--nowrap">{l.actorName ?? "—"}</TableCell>
                <TableCell className="pxl-datatable__td--wrap">
                  {fields.length === 0 ? (
                    ACTION_LABEL[l.action]
                  ) : (
                    <span style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
                      {fields.map(([f, [from, to]]) => (
                        <span key={f}>
                          {FIELD_LABEL[f] ?? f}: <span style={secondary}>{show(f, from, names)}</span> → {show(f, to, names)}
                        </span>
                      ))}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {pagination}
    </div>
  );
}

