import { Text } from "@/pixel";

export type StockCard = { id: string; name: string; brand: string | null; unit: string; systemQty: string };

/**
 * The printable stock cards of a cycle count ("Print stock cards"). Hidden on
 * screen; when printing, only the cards show.
 *
 * Exception to "no hand-written CSS": a print layout needs an @media print rule,
 * which neither tokens nor inline styles can express. The selectors use a data
 * attribute so no class name is invented.
 */
export function PrintStockCards({ startedLabel, cards }: { startedLabel: string; cards: StockCard[] }) {
  return (
    <>
      <style>{`
        [data-stock-print] { display: none; }
        @media print {
          body * { visibility: hidden !important; }
          [data-stock-print], [data-stock-print] * { visibility: visible !important; }
          [data-stock-print] { display: block; position: absolute; top: 0; left: 0; width: 100%; background: var(--mp-colors-background-surface); }
        }
      `}</style>
      <div data-stock-print="cards" aria-hidden="true">
        <div style={{ marginBottom: "var(--mp-spacing-6)" }}>
          <Text as="h2" size="h2" weight="semiBold">
            Stock cards
          </Text>
          <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
            {startedLabel}
          </Text>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--mp-spacing-4)" }}>
          {cards.map((card) => (
            <div
              key={card.id}
              style={{
                breakInside: "avoid",
                border: "1px solid var(--mp-colors-border-default)",
                borderRadius: "var(--pxl-radius-md)",
                padding: "var(--mp-spacing-4)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "var(--mp-spacing-4)",
                  marginBottom: "var(--mp-spacing-4)",
                }}
              >
                <div>
                  <Text as="h3" size="h3" weight="semiBold">
                    {card.name}
                  </Text>
                  {card.brand && (
                    <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                      {card.brand}
                    </Text>
                  )}
                  <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                    Unit: {card.unit}
                  </Text>
                </div>
                <div style={{ textAlign: "right" }}>
                  <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                    System qty
                  </Text>
                  <Text as="p" size="body">
                    {card.systemQty}
                  </Text>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {["Counted qty:", "In-use qty:", "Counter:", "Note:"].map((line) => (
                  <Text
                    key={line}
                    as="p"
                    size="body"
                    style={{ borderBottom: "1px solid var(--mp-colors-border-default)", paddingBottom: "var(--mp-spacing-5)" }}
                  >
                    {line}
                  </Text>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
