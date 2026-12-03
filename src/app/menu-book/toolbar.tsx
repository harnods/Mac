"use client";

import { Button } from "@/pixel";

/**
 * The bar above the menu book (not printed): back to Products, and Save as
 * PDF, which opens the browser's print dialog (pick "Save as PDF").
 */
export function MenuBookToolbar() {
  return (
    <div
      data-no-print
      style={{
        width: "210mm",
        margin: "0 auto 16px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "var(--mp-spacing-3)",
      }}
    >
      <Button variant="ghost" href="/inventory/products">
        Back to products
      </Button>
      <Button type="button" onClick={() => window.print()}>
        Save as PDF
      </Button>
    </div>
  );
}
