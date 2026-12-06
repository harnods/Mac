"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ActionsMenu, Button, SegmentedControl, Select } from "@/pixel";
import { MENU_BOOK_THEMES, type MenuBookTheme } from "./themes";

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
 * The bar above the menu book (not printed): back to Products, the theme,
 * with photos or text only, and Save as PDF with a dropdown for the photo size (Small, to send: resized photos, a
 * light PDF; Full size: the original photos). Picking one shows the book in
 * that size, waits for its photos, then opens the print dialog (pick "Save as
 * PDF").
 */
export function MenuBookToolbar({ size, theme, photos }: { size: "small" | "full"; theme: MenuBookTheme; photos: boolean }) {
  const router = useRouter();
  const params = useSearchParams();

  /** The book's URL with these choices (defaults left out). */
  const url = (o: { size?: "small" | "full"; theme?: MenuBookTheme; photos?: boolean; print?: boolean }) => {
    const q = new URLSearchParams();
    const sz = o.size ?? size;
    const th = o.theme ?? theme;
    const ph = o.photos ?? photos;
    if (sz === "full") q.set("size", "full");
    if (th !== "classic") q.set("theme", th);
    if (!ph) q.set("photos", "off");
    if (o.print) q.set("print", "1");
    const s = q.toString();
    return s ? `/menu-book?${s}` : "/menu-book";
  };

  // Arrived from the dropdown with another size: print once the photos are in.
  useEffect(() => {
    if (params.get("print") !== "1") return;
    router.replace(url({}));
    void printWhenLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save(choice: "small" | "full") {
    if (choice === size || !photos) {
      void printWhenLoaded();
      return;
    }
    router.push(url({ size: choice, print: true }));
  }

  return (
    <div
      data-no-print
      style={{
        width: "210mm",
        margin: "0 auto 16px",
        boxSizing: "border-box",
        // Its own white bar, so it reads on every theme (the dark one too).
        position: "sticky",
        top: "var(--mp-spacing-3)",
        zIndex: 1,
        padding: "var(--mp-spacing-2) var(--mp-spacing-3)",
        background: "var(--mp-colors-background-stage)",
        color: "var(--mp-colors-text-default)",
        borderRadius: "var(--pxl-radius-xl)",
        boxShadow: "0 1px 4px rgba(0,0,0,.12)",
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
        <Select
          aria-label="Theme"
          value={theme}
          onChange={(e) => router.replace(url({ theme: e.target.value as MenuBookTheme }), { scroll: false })}
          options={MENU_BOOK_THEMES}
        />
        <SegmentedControl
          name="menu-book-photos"
          ariaLabel="Photos"
          value={photos ? "on" : "off"}
          onChange={(v) => router.replace(url({ photos: v === "on" }), { scroll: false })}
          options={[
            { value: "on", label: "With photos" },
            { value: "off", label: "Text only" },
          ]}
        />
        {photos ? (
          <ActionsMenu
            label="Save as PDF"
            groups={[
              [
                { label: "Small, to send", onClick: () => save("small") },
                { label: "Full size", onClick: () => save("full") },
              ],
            ]}
          />
        ) : (
          <Button onClick={() => save(size)}>Save as PDF</Button>
        )}
      </div>
    </div>
  );
}
