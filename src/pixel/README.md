# Pixel — Machitori's design system

Everything visual in the back office comes from here: components, patterns,
icons and design tokens. Change it here once and every screen follows.
Import from `@/pixel` (icons from `@/pixel/icons`). Nothing else in the app
defines buttons, colours, radii or spacing.

It is the React port of Mekari Pixel 3 (DT2.4 Enterprise) from
ai-gateway-fe's `src/components/pixel`, plus the app-level patterns that repo
keeps outside the library.

## Where things live

| What | Where | Notes |
|---|---|---|
| Primitive tokens (`--mp-*`) | `tokens/pixel-tokens.css` | Generated: `node scripts/build-pixel-tokens.mjs`. Don't edit. |
| **Design decisions (`--pxl-*`)** | **`tokens/decisions.css`** | **The single source.** Radius, hover, selected, focus, per-variant button states, type scale. Edit one line → every component changes. |
| Host aliases | `tokens/host.css` | Names the library reads from its host app (`--space-5`, `--radius-modal`…), pointed at Pixel tokens. |
| Old-page bridge | `tokens/legacy-bridge.css` | shadcn variables (`--primary`, `--border`, `--ring`…) → Pixel tokens, for pages not rebuilt yet. |
| Component styles | `pixel-library.css` | `.pxl-*` rules, reading the tokens above. |
| Pattern styles | `patterns.css` | Empty state, pagination layout, font switch. |
| Entry | `pixel.css` | Imported once in `src/app/layout.tsx`. |
| Components | `*.tsx` (Button, Modal, Table, Select…) | Props: `COMPONENTS.md`. Rules: `AGENTS.md`. |
| Patterns | `patterns/` | BaseLayout, HeaderBar, Sidebar, PageTitle, Pagination, **Page**, **EmptyState**, **ToastHost**, **FormLayout/FormSection/FormRow/FormActions**, **FilterBar/UrlSearchInput/UrlFilterSelect**, **UrlPagination**, **RowActions/ActionsMenu**, **AssignDrawer** (two-column assign: available on the left, assigned on the right), **DetailBody/DetailSection/InfoList**, **ColumnsMenu**. |
| Icons | `icons/`, `data/pixelIconBase.ts`, `public/pixel-icons/` | Lucide names → Pixel glyphs. |
| Toasts | `toast-store.ts` | `import { toast } from "@/pixel"`. |
| Status → badge colour | `status.ts` | `badgeColor("draft")`. Add statuses here only. |
| Design rules | `docs/RULES.md`, `docs/reachable-states.md`, `docs/patterns/` | The `rule/*` registry + page patterns. A rule beats a mockup. |

## One component per job

- **Button** is the only button. Variants: `primary` · `secondary` · `ghost` ·
  `danger` · `dangerSubtle` · `dangerOutline` · `tertiary` · `textLink`.
  `href="/path"` makes it a Next link, `as="a"` a plain anchor, `iconOnly` the
  36px icon button. Something that cannot be a `<Button>` (a `<label>` around a
  file input) takes `buttonClassName({ variant })` — same classes, same source.
- **Page** is every back-office page: `PageTitle` bar (title, breadcrumb,
  actions) **outside** the white stage, then the stage. Every back-office page
  renders one; the shell (BaseLayout `bare`) never adds a stage itself.
- Missing a component? Add it here (and to `COMPONENTS.md`), never inline in a page.

## Checks

- `bash scripts/pixel-check.sh` — pixel-police over migrated files (cites `rule/*`).
- `node scripts/build-pixel-tokens.mjs` — regenerate primitives after upgrading
  `@mekari/pixel3-postcss` / `@mekari/pixel3-theme`.
