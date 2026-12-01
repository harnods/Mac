"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Popover, PopoverListItem, Tooltip } from "@/components/pixel";
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from "@/data/pixelIconBase";

export type AppKey = "orders" | "store" | "hr";

export const APPS: { key: AppKey; label: string; href: string }[] = [
  { key: "orders", label: "Orders", href: "/orders" },
  { key: "store", label: "Store", href: "/inventory/ingredients" },
  { key: "hr", label: "HR", href: "/hr/crew" },
];

/**
 * The product switcher at the far left of the header, as erp-app's
 * ErpProductSwitcher: an icon button on the dark header opening the product
 * list. The trigger is the library's header icon button (36px, inverse glyph,
 * veil on hover — global-header-bar.md), as the reference AppShell draws its
 * own header controls. Menu items are text-only (rule/popover-no-icons).
 */
export function ProductSwitcher({ active, apps }: { active: AppKey; apps: typeof APPS }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const mask = `url(${PIXEL_ICON_BASE}/application-outline.svg?v=${PIXEL_ICON_VERSION})`;

  return (
    <Popover
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-start"
      trigger={
        <Tooltip content="Switch app" placement="bottom">
          <button
            type="button"
            className="pxl-headerbar__icon-btn"
            aria-label="Switch app"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <span style={{ WebkitMaskImage: mask, maskImage: mask }} aria-hidden="true" />
          </button>
        </Tooltip>
      }
    >
      {apps.map((a) => (
        <PopoverListItem
          key={a.key}
          isActive={a.key === active}
          onClick={() => {
            setOpen(false);
            router.push(a.href);
          }}
        >
          {a.label}
        </PopoverListItem>
      ))}
    </Popover>
  );
}
