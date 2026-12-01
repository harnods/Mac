import { type ReactNode } from "react";
import { ContentList, Text } from "@/pixel";

export type SummaryField = { label: ReactNode; value: ReactNode; hidden?: boolean };

/**
 * The header summary of a transaction detail page (details-page-format.md
 * § A.4): the record's key facts as a grid of vertical label/value pairs
 * (ContentList, empty → "—"), with the one emphasized amount top-right.
 * Used by the purchase and sales entry detail pages.
 */
export function TransactionSummary({
  fields,
  emphasis,
  columns = 4,
}: {
  fields: SummaryField[];
  /** The headline amount (e.g. Net sales), large, right-aligned. */
  emphasis?: { label: ReactNode; value: ReactNode };
  columns?: number;
}) {
  const visible = fields.filter((f) => !f.hidden);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "var(--mp-spacing-6)",
        flexWrap: "wrap",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          columnGap: "var(--mp-spacing-6)",
          rowGap: "var(--mp-spacing-2)",
          flex: 1,
          minWidth: 0,
        }}
      >
        {visible.map((f, i) => (
          <ContentList key={i} label={f.label}>
            {f.value === null || f.value === undefined || f.value === "" ? "—" : f.value}
          </ContentList>
        ))}
      </div>
      {emphasis && (
        <div style={{ textAlign: "right" }}>
          <ContentList label={emphasis.label}>
            <Text as="span" size="h1" weight="semiBold">
              {emphasis.value}
            </Text>
          </ContentList>
        </div>
      )}
    </div>
  );
}

export type TotalsRow = { label: ReactNode; value: ReactNode; hidden?: boolean };

/**
 * A transaction's totals (details-page-format.md § A.6): label / amount rows
 * at 14px, a dashed rule, then the total in H3. `subtotal` (the first row)
 * also reads as H3. Used by the sales entry detail and forms.
 */
export function TotalsList({
  rows,
  total,
  subtotalFirst = false,
}: {
  rows: TotalsRow[];
  total: { label: ReactNode; value: ReactNode };
  /** The first row is a subtotal: H3 like the total. */
  subtotalFirst?: boolean;
}) {
  const line = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--mp-spacing-4)",
  } as const;
  const visible = rows.filter((r) => !r.hidden);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      {visible.map((r, i) => {
        const strong = subtotalFirst && i === 0;
        return (
          <div key={i} style={line}>
            <Text as="span" size={strong ? "h3" : "body"} weight={strong ? "semiBold" : "regular"}>
              {r.label}
            </Text>
            {typeof r.value === "string" || typeof r.value === "number" ? (
              <Text as="span" size={strong ? "h3" : "body"} weight={strong ? "semiBold" : "regular"}>
                {r.value}
              </Text>
            ) : (
              <div>{r.value}</div>
            )}
          </div>
        );
      })}
      <div
        aria-hidden="true"
        style={{ borderTop: "var(--mp-border-widths-sm) dashed var(--mp-colors-border-default)" }}
      />
      <div style={line}>
        <Text as="span" size="h3" weight="semiBold">
          {total.label}
        </Text>
        <Text as="span" size="h3" weight="semiBold">
          {total.value}
        </Text>
      </div>
    </div>
  );
}
