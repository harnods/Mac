# Pixel 3 design docs (Machitori back office)

The back office is moving to Mekari Pixel 3 (DT2.4 Enterprise), using the React
port of the component library in `src/components/pixel/`. These docs are copied
from the two reference apps and are the rules every migrated page follows:

- `RULES.md` — the `rule/*` registry (React). A rule beats any mockup.
- `reachable-states.md` — the states a list, form or detail page must cover.
- `patterns/` — page title bar, filter bar, buttons, forms, modal, drawer,
  toast and badges (React, from ai-gateway-fe); index page, table, pagination
  and global header (from erp-app — Vue, but the layout and rules carry over to
  the React `Table` / `Pagination` / `HeaderBar`).
- `src/components/pixel/AGENTS.md` and `COMPONENTS.md` — the library's own
  golden rules and the props of every component.

Machitori specifics:

- The shell (`src/components/shell/pixel-shell.tsx`) is Pixel's `BaseLayout`.
  A migrated route is listed in `src/components/shell/migrated-routes.ts` with
  its title; it puts title-bar actions in `<PageTitleActions>`.
- Toasts: `import { toast } from "@/lib/toast"` (Pixel `Toast`, one host).
- Empty states: `src/components/app-ui/empty-state.tsx`.
- Status badge colours: `src/lib/status-badge.ts`.
- `bash scripts/pixel-check.sh` runs pixel-police over the migrated files.
- `src/components/app-ui/app-ui.css` holds the few host-app pieces the library
  expects (token aliases, pagination layout, empty state) — tokens only.
