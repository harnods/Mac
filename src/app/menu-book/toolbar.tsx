"use client";

import { useRouter } from "next/navigation";
import { Button, SegmentedControl, Text } from "@/pixel";

/**
 * The bar above the menu book (not printed): back to Products, the photo size
 * (Small: resized photos, a light PDF to send; Full size: the original
 * photos, for printing), and Save as PDF, which opens the browser's print
 * dialog (pick "Save as PDF").
 */
export function MenuBookToolbar({ size }: { size: "small" | "full" }) {
  const router = useRouter();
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
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
        <Text as="span" size="body">
          Photo size
        </Text>
        <SegmentedControl
          name="menu-book-size"
          ariaLabel="Photo size"
          value={size}
          onChange={(v) => router.replace(v === "full" ? "/menu-book?size=full" : "/menu-book")}
          options={[
            { value: "small", label: "Small, to send" },
            { value: "full", label: "Full size" },
          ]}
        />
        <Button type="button" onClick={() => window.print()}>
          Save as PDF
        </Button>
      </div>
    </div>
  );
}
