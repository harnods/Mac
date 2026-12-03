'use client';

import Link from 'next/link';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../data/pixelIconBase';

export interface ProductRailItem {
  key: string;
  label: string;
  /**
   * Pixel icon base name: `{icon}-outline` when idle, `{icon}-fill` when
   * active. A path starting with "/" is used as is for both.
   */
  icon: string;
  href: string;
}

/**
 * Pattern: **ProductRail** — the product (app) switcher as erp-app's
 * ErpNavbarGroup: a 56px dark column at the far left, before the level-1 nav,
 * on the header's dark ground. Each product is an icon over its label; the
 * active one shows the fill icon on a lighter tile. Pass it with the level-1
 * nav in BaseLayout's `sidebarLevel1`.
 */
export function ProductRail({
  items,
  activeKey,
  onSelect,
}: {
  items: ProductRailItem[];
  activeKey: string;
  /** Called on every app click (also the current app, which may not navigate). */
  onSelect?: (key: string) => void;
}) {
  const mask = (name: string) => `url(${PIXEL_ICON_BASE}/${name}.svg?v=${PIXEL_ICON_VERSION})`;
  return (
    <nav className="pxl-product-rail" aria-label="Apps">
      {items.map((item) => {
        const active = item.key === activeKey;
        // A path ("/x.svg") is one image for both states.
        const icon = item.icon.startsWith('/')
          ? `url(${item.icon})`
          : mask(`${item.icon}-${active ? 'fill' : 'outline'}`);
        return (
          <Link
            key={item.key}
            href={item.href}
            className={['pxl-product-rail__item', active && 'is-active'].filter(Boolean).join(' ')}
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect?.(item.key)}
          >
            <span className="pxl-product-rail__icon" aria-hidden="true">
              <span style={{ WebkitMaskImage: icon, maskImage: icon }} />
            </span>
            <span className="pxl-product-rail__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
