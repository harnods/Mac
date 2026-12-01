/**
 * Where the shipped components load their icons from.
 *
 * This is one string, and it lives alone in its own module on purpose.
 *
 * It used to sit at the top of `pixelIcons.ts`, next to `PIXEL_ICON_GROUPS` —
 * the auto-generated table of all 418 Pixel icons, which is ~18 kB of the
 * bundle. `AppShell` is always mounted and reaches this constant through
 * `patterns/HeaderBar` and `patterns/SidebarNavLevel1`, so `pixelIcons.ts` was
 * in the entry graph; the icon *table* is used only by `PixelIconGallery` and
 * the `/pixel` preview pages, which are lazy. A module imported by both the
 * entry and a lazy chunk is placed in the entry chunk and must keep exporting
 * everything the lazy chunk imports — so the table could not be shaken out,
 * and every user downloaded all 418 icon names before first paint to give the
 * header a 14-character path.
 *
 * `pixelIcons.ts`'s own comments already drew this line ("the finite set of
 * icons the shipped components actually use" versus "the full icon catalog
 * gallery (dev-only /pixel showcase)"). This module is that line, expressed
 * where the bundler can see it.
 *
 * So: anything rendered in the product imports `PIXEL_ICON_BASE` from here.
 * Only `/pixel` imports from `pixelIcons.ts`.
 *
 * The icons themselves are vendored into `public/pixel-icons/` rather than
 * loaded from the CDN, so a blocked or slow cdn.mekari.design never leaves an
 * app icon blank. Keep that directory in sync when a component uses a new one.
 */
export const PIXEL_ICON_BASE = '/pixel-icons';

/**
 * The vendored icon set's version, in every URL an icon loads from: a glyph's
 * `<use>` (`/pixel-icons/add.svg?v=…#i`) and every CSS mask (the rail, header,
 * toasts, modals). The files keep their names when their
 * contents change, and the CDN in front of production and every browser cache
 * them for a day (and serve them stale for a week): after EVO-355 rewrote them
 * to hold the `#i` symbol, both kept serving the old files and icons drew
 * nothing (EVO-368). A new version is a new URL. `pixelIconVersion.test.ts`
 * fails until this matches the files, so a change to them cannot ship without it.
 */
export const PIXEL_ICON_VERSION = 'fe8b0c1d';
