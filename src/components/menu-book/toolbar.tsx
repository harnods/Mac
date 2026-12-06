"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ActionsMenu, Button, FilterBar, SegmentedControl, Select } from "@/pixel";
import { MENU_BOOK_THEMES, menuBookUrl, type MenuBookOptions, type MenuBookTheme } from "./themes";

/** The filter bar above the preview: the theme, and with photos or text only (in the URL). */
export function MenuBookControls(o: MenuBookOptions) {
  const router = useRouter();
  const go = (next: Partial<MenuBookOptions>) => router.replace(menuBookUrl("/menu-book", { ...o, ...next }), { scroll: false });
  return (
    <FilterBar
      left={
        <>
          <Select
            aria-label="Theme"
            value={o.theme}
            onChange={(e) => go({ theme: e.target.value as MenuBookTheme })}
            options={MENU_BOOK_THEMES}
          />
          <SegmentedControl
            name="menu-book-photos"
            ariaLabel="Photos"
            value={o.photos ? "on" : "off"}
            onChange={(v) => go({ photos: v === "on" })}
            options={[
              { value: "on", label: "With photos" },
              { value: "off", label: "Text only" },
            ]}
          />
        </>
      }
    />
  );
}

/**
 * Save as PDF: opens the book's print page in a new tab, which opens the print
 * dialog once its photos are in (pick "Save as PDF"). With photos, a choice of
 * size: Small, to send (resized photos, a light PDF), or Full size.
 */
export function MenuBookSave(o: MenuBookOptions) {
  const open = (full: boolean) => window.open(menuBookUrl("/print/menu-book", { ...o, full }, { print: "1" }), "_blank", "noopener");
  if (!o.photos) return <Button onClick={() => open(false)}>Save as PDF</Button>;
  return (
    <ActionsMenu
      label="Save as PDF"
      groups={[
        [
          { label: "Small, to send", onClick: () => open(false) },
          { label: "Full size", onClick: () => open(true) },
        ],
      ]}
    />
  );
}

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

/** On the print page: open the print dialog when the photos are in, and a button to open it again. */
export function PrintOnLoad({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (auto) void printWhenLoaded();
  }, [auto]);
  return (
    <div data-no-print style={{ width: "210mm", margin: "0 auto 16px", display: "flex", justifyContent: "flex-end" }}>
      <Button onClick={() => void printWhenLoaded()}>Save as PDF</Button>
    </div>
  );
}
