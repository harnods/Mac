"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ActionsMenu, Button } from "@/pixel";

/** Print once every photo on the page has loaded (or failed). */
async function printWhenLoaded() {
  const imgs = [...document.querySelectorAll<HTMLImageElement>(".menu-book img")];
  await Promise.all(
    imgs.map((img) =>
      img.complete
        ? null
        : new Promise((done) => {
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          }),
    ),
  );
  window.print();
}

/**
 * The bar above the menu book (not printed): back to Products, and Save as
 * PDF with a dropdown for the photo size (Small, to send: resized photos, a
 * light PDF; Full size: the original photos). Picking one shows the book in
 * that size, waits for its photos, then opens the print dialog (pick "Save as
 * PDF").
 */
export function MenuBookToolbar({ size }: { size: "small" | "full" }) {
  const router = useRouter();
  const params = useSearchParams();

  // Arrived from the dropdown with another size: print once the photos are in.
  useEffect(() => {
    if (params.get("print") !== "1") return;
    router.replace(size === "full" ? "/menu-book?size=full" : "/menu-book");
    void printWhenLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save(choice: "small" | "full") {
    if (choice === size) {
      void printWhenLoaded();
      return;
    }
    router.push(choice === "full" ? "/menu-book?size=full&print=1" : "/menu-book?print=1");
  }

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
      <ActionsMenu
        label="Save as PDF"
        groups={[
          [
            { label: "Small, to send", onClick: () => save("small") },
            { label: "Full size", onClick: () => save("full") },
          ],
        ]}
      />
    </div>
  );
}
