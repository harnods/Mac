"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export type StockCard = { id: string; name: string; brand: string | null; unit: string; systemQty: string };

/**
 * The printable counting sheet of a stock count ("Print stock cards"): one
 * compact table of every item with blank columns to write the counted and
 * in-use quantities. Hidden on screen. It renders straight under <body> so the
 * app's full-height, scrolling layout can't clip it: printing shows only the
 * sheet, over as many pages as the items need (the header repeats per page).
 *
 * Exception to "no hand-written CSS": a print layout needs @media print / @page
 * rules, which neither tokens nor inline styles can express.
 */
export function PrintStockCards({ startedLabel, cards }: { startedLabel: string; cards: StockCard[] }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the portal target exists only in the browser
    setHost(document.body);
  }, []);
  if (!host) return null;

  return createPortal(
    <div data-stock-print="sheet" aria-hidden="true">
      <style>{`
        [data-stock-print] { display: none; }
        @media print {
          @page { margin: 10mm; }
          html, body { height: auto !important; overflow: visible !important; background: #fff !important; }
          body > *:not([data-stock-print]) { display: none !important; }
          [data-stock-print] { display: block; font-family: var(--mp-fonts-body); color: #000; }
          [data-stock-print] h1 { font-size: 14px; margin: 0; }
          [data-stock-print] .sheet-sub { font-size: 10px; margin: 2px 0 8px; color: #444; }
          [data-stock-print] table { width: 100%; border-collapse: collapse; font-size: 10px; }
          [data-stock-print] thead { display: table-header-group; }
          [data-stock-print] tr { break-inside: avoid; }
          [data-stock-print] th, [data-stock-print] td { border: 1px solid #999; padding: 3px 5px; text-align: left; vertical-align: top; }
          [data-stock-print] th { background: #eee; font-weight: 600; }
          [data-stock-print] .num { text-align: right; white-space: nowrap; }
          [data-stock-print] .blank { height: 22px; }
          [data-stock-print] .brand { color: #555; }
        }
      `}</style>
      <h1>Stock count sheet</h1>
      <p className="sheet-sub">
        {startedLabel} · {cards.length} items · Counter: ______________________
      </p>
      <table>
        <thead>
          <tr>
            <th className="num" style={{ width: 24 }}>
              No
            </th>
            <th>Item</th>
            <th style={{ width: 40 }}>Unit</th>
            <th className="num" style={{ width: 70 }}>
              System qty
            </th>
            <th style={{ width: "16%" }}>Counted qty</th>
            <th style={{ width: "16%" }}>In-use qty</th>
            <th style={{ width: "24%" }}>Note</th>
          </tr>
        </thead>
        <tbody>
          {cards.map((card, i) => (
            <tr key={card.id}>
              <td className="num">{i + 1}</td>
              <td>
                {card.name}
                {card.brand && <span className="brand"> · {card.brand}</span>}
              </td>
              <td>{card.unit}</td>
              <td className="num">{card.systemQty}</td>
              <td className="blank" />
              <td className="blank" />
              <td className="blank" />
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    host,
  );
}
