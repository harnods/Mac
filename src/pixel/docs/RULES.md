# ERP design rules — canonical registry (React / ai-gateway-fe)

This is the **single source of truth** for accepted design decisions in
**ai-gateway-fe**. It exists because code shows _what_ shipped, not _why_ one
pattern became the standard — that reasoning is captured here so every agent (and
human) resolves the same way.

> **React port.** ai-gateway-fe is React 19 + TypeScript; UI comes from the Pixel
> React library in `src/components/pixel/` (`Button`, `Modal`, `Drawer`, `Select`,
> `Autocomplete`, `Icon`, …) with camelCase JSX props (`variant`, `size`,
> `isRounded`, `isFullWidth`, `leftIcon`, `rightIcon`, `isDisabled`, `isLoading`).
> Decision tokens are `--pxl-*` (see `src/components/pixel/pixel-library.css` and
> `AGENTS.md`) layered over `--mp-*` primitives. This registry pairs with two other
> React sources — **`src/components/pixel/AGENTS.md`** (library golden rules +
> `--pxl-*` tokens) and **`docs/architecture/UI_STANDARDS.md`** (app-level tokens,
> `--accent`, focus, colour modes). Tables, date-range pickers, and accounting
> surfaces (journal/approval/invoices) from the original erp-app are **not** part of
> this repo and their rules were dropped.

## How to read a rule

Every rule has:

- **`rule/<id>`** — a stable identifier. Cite it in PRs, commits, and reviews
  (e.g. "fixed per `rule/btn-cancel-ghost`"). Never renumber; deprecate instead.
- **Do / Don't** — one _observable_ statement, verifiable from the rendered UI or
  the diff.
- **Why** — the user/consistency reason.
- **Lint** — `pixel-police` if `.claude/scripts/pixel-police.sh` flags it
  mechanically; `review` if it needs human/agent judgment.

---

## Authority hierarchy (how to resolve conflicts)

When inputs disagree — a mockup vs a rule, a screenshot vs the standard — resolve
in this order, highest wins:

1. **Explicit user goal in this task.**
2. **A rule in this file** (`rule/*`) — beats any mockup detail. A Figma export
   showing a native `<select>` does **not** override `rule/token-no-raw-html`.
3. **`docs/architecture/UI_STANDARDS.md`** / **`src/components/pixel/AGENTS.md`**.
4. **A pattern doc** in `docs/patterns/*`.
5. **An adjacent shipped page** that already follows the rules.
6. **General taste / your training prior** — lowest. Never overrides 2–5.

If a mockup conflicts with a rule, follow the rule and say so. If you believe the
rule is wrong, propose changing _this file_ — do not silently deviate in one page.

---

## Rejected reflexes — reject these on sight

These are the off-standard defaults your training prior produces most often.

| Reflex (what you'll instinctively reach for)                     | Reject → use                                                       | Rule                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Raw `<button>` / `<input>` / `<select>` / `<textarea>`           | the Pixel React component                                          | `rule/token-no-raw-html`                                           |
| Importing a UI widget from another library                       | a `src/components/pixel/` component (or ask)                       | `rule/pixel-lib-only`                                              |
| `isDisabled` a button until the form is valid                    | keep clickable + inline error                                      | `rule/btn-no-disabled-validation`                                  |
| Toast for a validation/error message                             | inline error near the field                                        | `rule/form-errors-inline`                                          |
| Form fields flush together / uneven gaps                         | 20px column gap (`var(--space-5)`)                                 | `rule/form-field-gap-20`                                           |
| Gray text on a secondary button                                  | default (near-black) label + bold border                           | `rule/btn-secondary-black`                                         |
| `secondary` variant for a Cancel button                          | `variant="ghost"`                                                  | `rule/btn-cancel-ghost`                                            |
| `boxShadow` to lift a card                                       | 1px border                                                         | `rule/surface-border-no-shadow`                                    |
| A bordered box around each repeated group in a form              | flat groups separated by spacing only                              | `rule/form-repeat-no-box`                                          |
| A select hugging its text or spanning the whole form             | 3 of 12 columns, two per row in the 6-column form                  | `rule/select-3-col`                                                |
| Italic for a note/caption/hint                                   | smaller size + secondary color                                     | `rule/type-no-italic`                                              |
| Regular-weight H1 / H2 / H3 heading                              | headings are always semibold                                       | `rule/type-heading-semibold`                                       |
| 13px / 11px / 15px text, or a line height off its pair           | 24/36, 20/28, 16/24, 14/20, 12/16 only                             | `rule/type-scale`                                                  |
| Hardcoded `px` / hex color                                       | `var(--pxl-*)` / `var(--mp-*)` / `--accent` tokens                 | `rule/token-no-hardcoded-color`, `rule/token-no-hardcoded-spacing` |
| `size="md"` on a button                                          | omit size (md is default)                                          | `rule/btn-no-size-md`                                              |
| `size="sm"` on primary/danger/ghost                              | drop it (sm = secondary bulk-bar only)                             | `rule/btn-sm-secondary-only`                                       |
| An icon on a danger button                                       | text-only danger                                                   | `rule/btn-danger-no-icon`                                          |
| `leftIcon` on any button that isn't `New <noun>`                 | text-only (icon only on create)                                    | `rule/btn-icon-add-only`                                           |
| An icon-only button at text padding / 24px glyph                 | `iconOnly` = 36×36 square + 20px `<Icon size="sm">`                | `rule/btn-icon-36`                                                 |
| `isFullWidth` on a button                                        | button hugs content                                                | `rule/btn-no-full-width`                                           |
| A leading icon on a menu item                                    | text-only menu item                                                | `rule/popover-no-icons`                                            |
| Danger action that runs on click                                 | opens a confirm `Modal` first                                      | `rule/btn-danger-confirm`                                          |
| Placeholder text used as a label                                 | no placeholder; label the field                                    | `rule/input-no-placeholder`                                        |
| A raw `<svg>` / emoji as a UI icon                               | an icon from `components/pixel/icons`                              | `rule/icon-pixel-library`                                          |
| Reading `isAdmin` / comparing a role string in a component       | `<RoleGate can="…">`                                               | `rule/access-gate-rolegate`                                        |
| Shipping only the populated success case                         | design every reachable state                                       | `reachable-states.md`                                              |
| A "this page lets you…" subtitle under a title                   | title → straight to content                                        | `rule/no-page-description-subtitle`                                |
| A link / inline text action in `--accent` green or a tinted chip | Pixel `TextLink` look: `--mp-colors-text-link`, underline on hover | `rule/link-textlink`                                               |

---

## Buttons — source: `docs/patterns/Button.md`

- **`rule/btn-pixel-standard`** — _Do:_ build buttons with the Pixel React
  **`<Button>`** (`@/components/pixel`). _Don't:_ hand-roll a `<button>` or restyle
  one. **Why:** one button implementation, driven by the design system. **Lint:**
  pixel-police (raw `<button>`).
- **`rule/btn-cancel-ghost`** — _Do:_ every button labelled Cancel / Close /
  Dismiss / Back / Keep editing uses **`variant="ghost"`**. _Don't:_ use secondary
  for Cancel. **Why:** dismiss is not an action; ghost keeps one visual action per
  screen. **Lint:** pixel-police (heuristic).
- **`rule/btn-secondary-black`** — _Do:_ the secondary button reads with a
  **default (near-black) label + bold neutral border** (the Enterprise look the
  library ships). _Don't:_ leave a brand-blue/gray muted label. **Why:** ERP
  secondary is a real action, must read as clickable. **Lint:** review.
- **`rule/btn-ghost-regular`** — _Do:_ ghost buttons use **regular** weight.
  **Why:** ghost is the lowest-emphasis action. **Lint:** review.
- **`rule/btn-one-primary`** — _Do:_ exactly one `variant="primary"` per
  screen/modal. **Why:** two primaries = no primary. **Lint:** review.
- **`rule/btn-always-pill`** — _Do:_ ERP buttons are pill-rounded (`isRounded`, the
  `--pxl-control-radius` default). **Why:** house shape. **Lint:** review.
- **`rule/btn-no-size-md`** — _Do:_ omit `size` — **`md` is the default**. _Don't:_
  write `size="md"` (redundant). **Lint:** pixel-police.
- **`rule/btn-sm-secondary-only`** — _Do:_ `size="sm"` is allowed **only** in a
  bulk-action bar, and there every button is `variant="secondary"`. _Don't:_ use
  `size="sm"` on primary/danger/ghost, or anywhere outside a bulk bar. **Why:** one
  control height everywhere except that one dense context. **Lint:** pixel-police.
- **`rule/btn-danger-no-icon`** — _Do:_ keep danger buttons **text-only**. _Don't:_
  put `leftIcon`/`rightIcon` on `variant="danger"`. **Lint:** pixel-police.
- **`rule/btn-icon-add-only`** — _Do:_ a button is **text-only by default** — the
  only button that carries a `leftIcon` is a **create button** (`New <noun>`,
  `rule/copy-add-noun-only`), for every variant. Any other icon (download, upload,
  filter, …) is added **only when explicitly requested**. _Don't:_ decorate
  Download / Upload / Save / Export buttons with a leading icon. **Lint:**
  pixel-police (heuristic via danger + size checks; icon-add is review).
- **`rule/btn-icon-36`** — _Do:_ an **icon-only button is a 36×36 square holding a
  20px icon** — pass `iconOnly` on `<Button>` and put the glyph in `<Icon size="sm">`
  (20px). Give it an `aria-label` (it has no text) and, when the action isn't
  obvious, a `<Tooltip>`. _Don't:_ ship a bare icon button at the default text
  padding, or size the glyph at 24px. **Lint:** pixel-police (flags icon buttons
  missing `iconOnly`).
- **`rule/btn-sm-dropdown-only`** — _Do:_ a `size="sm"` button may carry **only a
  `rightIcon` dropdown chevron**. _Don't:_ give a small button a `leftIcon`.
  **Lint:** pixel-police.
- **`rule/btn-no-full-width`** — _Do:_ buttons hug their content. _Don't:_ use
  `isFullWidth`. Full-width is a **responsive-only** footer behavior. **Lint:**
  pixel-police.
- **`rule/btn-group-gap-8`** — _Do:_ buttons in a `ButtonGroup` sit **8px apart**
  (the built-in spacing) — including the footer group. _Don't:_ override the gap.
  **Why:** one consistent button spacing. **Lint:** review.
- **`rule/btn-footer-group`** — _Do:_ form/modal/drawer footer actions live in a
  **`<ButtonGroup footer>`** — right-aligned on desktop, full-width stacked
  (primary on top) on mobile. Keep DOM order with the primary **last**. _Don't:_
  hand-roll per-page footer CSS. **Why:** one footer pattern. **Lint:** review.
- **`rule/btn-icon-tooltip`** — _Do:_ an **icon-only** button carries both an
  **`aria-label`** and a **`Tooltip`** naming the action. _Don't:_ ship a bare icon
  button with no hint. **Lint:** review.
- **`rule/tooltip-pill`** — _Do:_ every tooltip is the Pixel **`Tooltip`**, which
  draws a **pill**: inverse ground, 999px end-caps kept round under the squircle
  rule, 14px text; a long label may wrap within 300px. _Don't:_ style a tooltip
  per call site or hand-roll a boxed hint. **Why:** one tooltip shape across the
  app (owner, 2026-10-29). **Lint:** review.
- **`rule/scrollbar-native`** — _Do:_ leave scrollbars native: no `::-webkit-scrollbar`
  styling, no `scrollbar-width`/`scrollbar-color` on ordinary scroll boxes, so macOS shows
  its overlay bar only while scrolling. Put padding inside the scrolling element so the
  bar sits on the container's edge. A dense surface may hide its bar until hovered
  (chat list, transcript, details panel). _Don't:_ restyle the bar globally or per box,
  or leave a padded wrapper between the bar and the edge. **Why:** styling the pseudos
  turns the overlay bar into a permanent one, and a gap before the edge reads as broken
  (owner, 2026-11-06, replacing rule/scrollbar-overlay of 2026-10-29). **Lint:** review.
- **`rule/icon-pixel-library`** — _Do:_ import every icon from
  **`src/components/pixel/icons`** (same names as Lucide: `X`, `Plus`, …). Each name
  draws its Pixel design-system icon (`pixelIconMap.ts`, files vendored in
  `public/pixel-icons/` by `scripts/vendor-pixel-icons.mjs`) at Pixel's sizes, sm
  20px / md 24px (a smaller `size` rounds up). A name Pixel has no icon for yet keeps
  the Lucide glyph at those sizes until design adds one; check a name with the
  `mekari-pixel-web` MCP (`get-icon-name`) and add it to the map. _Don't:_ import
  `lucide-react` directly, or use a raw `<svg>`, an emoji, or an image as a UI icon.
  **Why:** one icon set, one size scale (owner, 2026-10-29). **Lint:**
  `no-restricted-imports` on `lucide-react` (eslint.config.js).
- **`rule/icon-pixel-stroke`** — _Do:_ every icon draws in Pixel's line weight, a
  1.5 stroke on the 24px artboard. Pixel icons already do; the Lucide ones still
  waiting for a Pixel icon are set to 1.5 once, by `svg.lucide` in
  `pixel-library.css`. _Don't:_ pass `strokeWidth` or hand-draw an SVG at another
  weight. **Why:** mixed 2 and 1.5 strokes read as two icon sets (owner,
  2026-10-29). **Lint:** review.
- **`rule/btn-danger-confirm`** — _Do:_ a **danger** button always opens a
  confirmation **`Modal`** (`size="md"`) before running the destructive action —
  never delete/void directly on click. Copy follows the **UXW** library: title
  **"Delete {object}?"**, body **"Deleted {object} cannot be restored."**, a danger
  confirm using the **same verb+noun** ("Delete product" — never "OK/Confirm"), and
  a ghost **Cancel**. Source:
  `.claude/skills/pixel-guardian/references/uxw-copy-library.md`. **Lint:**
  pixel-police (danger `onClick` in a file with no `<Modal>`) + review for copy.
- **`rule/btn-save-toast`** — _Do:_ a save / submit / approve / delete action shows
  a **success `Toast`** when it succeeds — a short past-participle phrase ("Changes
  saved", "[Object] deleted"), sentence case, no period. _Don't:_ stay silent after
  a successful submit, or use a toast for an error. **Lint:** review.
- **`rule/btn-dropdown-mppopover`** — _Do:_ a button that opens a menu of options
  **must** be a real **`Popover`** (`trigger` + list items). A chevron
  (`rightIcon`) is only ever the _trigger_. _Don't:_ render a chevron button that
  does nothing, or hand-roll a menu. **Lint:** review.
- **`rule/popover-no-icons`** — _Do:_ `Popover` menu items are **text-only** by
  default. _Don't:_ prefix menu items with a leading `Icon` unless explicitly
  requested. **Exception (owner, 2026-11-02):** Mekari Chat's message actions
  menu (\[...\] on a bubble) leads every item with a 20px Pixel icon, per Figma
  4505:1616. **Exception (owner, 2026-11-04):** a table column's sort menu
  (`ColumnSortMenu`, `TableSortMenu`) leads each option with a 16px direction
  icon (ArrowUp / ArrowDown, EyeOff for Hide column). **Exception (owner, 2026-11-15):**
  the Library row menu leads each item with a 20px Pixel icon, groups items with
  `PopoverDivider`, opens Preview and Organize as a `PopoverSubmenu` beside it, and
  is 200px wide (`minWidth`). **Exception (owner, 2026-11-19):** the agent
  composer's "+" menu (`ComposerPlusMenu`) leads Add files or photos, Connectors (Hash = Pixel `channel`, as in the L1 menu)
  and Skills with a 20px icon (Skills = GraduationCap, a Lucide fallback until Pixel has one); Connectors and Skills open as a
  `PopoverSubmenu` (a connector opens its tools in turn). **Lint:** review.
- **`rule/btn-no-disabled-validation`** — _Do:_ keep action buttons **clickable**;
  on invalid click show an **inline** error. _Don't:_ disable/grey a button to
  signal "not ready" (`isLoading` duplicate-submit lock is the only allowed
  disable). **Why:** disabled buttons hide _why_ and give no feedback. **Lint:**
  pixel-police.

## Forms & modals — source: `docs/patterns/Form.md`, `docs/patterns/Modal.md`

- **`rule/form-actions-always-present`** — _Do:_ footer **Cancel + primary** are
  always rendered. _Don't:_ hide/disable them based on preconditions. **Lint:**
  review.
- **`rule/form-field-gap-20`** — _Do:_ stack the fields of a form **20px apart**
  (`var(--space-5)`) — put them in a flex column with `gap: var(--space-5)` so
  every field, help text and inline error included, keeps the same rhythm. Any
  extra field (e.g. an organization picker) belongs **inside** that same column,
  not appended as a sibling. _Don't:_ leave fields flush, or mix gaps. **Why:** a
  single, consistent vertical rhythm reads as one form. **Lint:** review.
- **`rule/form-errors-inline`** — _Do:_ validation/errors render **inline** (via
  `FormControl` / `isInvalid` + a red caption near the field). _Don't:_ use a toast
  for a form/field error — toast is for **success/info** and **system/async
  failures** only. **Lint:** pixel-police (heuristic) + review.
- **`rule/form-edit-save-changes`** — _Do:_ edit-form primary = **"Save changes"**;
  create-form primary = **"Save"**. **Lint:** review.
- **`rule/modal-use-pixel-modal`** — _Do:_ every modal uses the Pixel **`Modal`**
  (+ `ModalContent/Header/Body/Footer/CloseButton`), `size="md"` for confirms,
  ghost Cancel + pill confirm. _Don't:_ hand-roll an overlay `<div>`. **Lint:**
  review.
- **`rule/modal-drawer-close-explicit-only`** — _Do:_ every `Modal` and `Drawer`
  sets **`isCloseOnEsc={false}` and `isCloseOnOverlayClick={false}`**, and always
  renders a real `ModalCloseButton`/× — that × (or an explicit Cancel/Save) is the
  ONLY way to dismiss it. _Don't:_ let a stray outside-click or Esc silently
  discard a modal/drawer and lose in-progress input. **Why:** accidental dismissals
  were discarding input. **Lint:** review.
- **`rule/input-no-placeholder`** — _Do:_ text inputs and textareas ship **with no
  placeholder**; label the field and leave the control empty. _Don't:_ use
  placeholder text as a label, hint, or example. **Why:** placeholders vanish on
  typing, fail contrast, and get mistaken for a value. **Lint:** review.
- **`rule/field-invalid-caption`** — _Do:_ the instant a field is invalid, render
  its **error caption directly below the field** using the **UXW error copy format**
  (say what's wrong + how to fix, sentence case). _Don't:_ signal an error only by a
  red border, or via a toast. Pairs with `rule/form-errors-inline`. **Lint:**
  review.
- **`rule/form-size-md-only`** — _Do:_ every form control is **`size="md"`** (the
  default) — inputs, selects, textareas, tag inputs. _Don't:_ use `size="sm"` on a
  form field. **Why:** one field height across the product. **Lint:** review.
- **`rule/input-char-counter`** — _Do:_ when a text input or textarea has a max
  length, cap it with the native `maxLength` attribute **and** show an **`n/max`**
  counter at the top-right of the label row. _Don't:_ leave a length-capped field
  with no counter, or put the counter below the field. **Why:** a consistent
  affordance for length limits. **Lint:** review.
- **`rule/checkbox-gap-built-in`** — _Do:_ the checkbox/radio↔label gap is built
  into `Checkbox`/`Radio`; put the label in the component (`label` prop / children).
  _Don't:_ add extra padding/margin that doubles the gap. **Lint:** review.
- **`rule/checkbox-multiline-top`** — _Do:_ when a checkbox/radio label is more than
  one line (wraps, or a title + caption), align the **box to the top**, level with
  the first line. _Don't:_ vertically-centre the box against a paragraph. **Lint:**
  review.
- **`rule/form-toggle-inline`** — _Do:_ a toggle field is **`Toggle` on the LEFT,
  label on the RIGHT**, left-aligned, with the built-in gap. _Don't:_ space-between
  across the form width or put the label first. **Lint:** review.

## Selects, filters & inputs — source: `docs/patterns/ErpFilterBar.md`

- **`rule/select-3-col`** — _Do:_ a select (Pixel `Autocomplete` / `Select`) in a form
  takes **3 of the stage's 12 columns**: two per row inside the 6-column form, a 24px
  gutter between them, each filling its column. _Don't:_ let a select hug its content or
  stretch across the whole form. **Why:** the owner's grid (2026-11-21, Meetings >
  Preferences); selects of one width line up. Below 1180px the form is full width, so
  each takes half. **Lint:** review.
- **`rule/select-pixel-component`** — _Do:_ every dropdown is a Pixel **`Select`**
  (static options, not typeable) or **`Autocomplete`** (type-to-filter) from
  `@/components/pixel`; both draw their own in-DOM popover menu. _Don't:_ use a raw
  native `<select>` (OS-drawn, unstyleable, clips) or a hand-rolled `<div>` fake
  select. **Why:** on-system, portaled, keyboard-correct. **Lint:** pixel-police
  (flags raw `<select>` via `rule/token-no-raw-html`).
- **`rule/select-active-neutral`** — _Do:_ a field's active+focus state = **neutral
  bold border + neutral ring** (the `--pxl-focus-ring-color` decision token).
  _Don't:_ a green/brand focus ring. **Lint:** review.
- **`rule/select-multi-inputtag`** — _Do:_ multi-value tag entry uses **`InputTag`**.
  _Don't:_ hand-roll toggle chips. **Lint:** review.
- **`rule/search-input-variant`** — _Do:_ a search field is **`Input
variant="search"`** (with `isClearable`). _Don't:_ hand-roll a search box.
  **Lint:** review.
- **`rule/segmented-control-pill`** — _Do:_ `SegmentedControl` is **pill-shaped**
  and the **active segment matches the selected decision tokens**
  (`--pxl-selected-*`) — never a green/brand square active. _Don't:_ leave a brand
  active or square shape. **Lint:** review.

## Data display — badge · tag · avatar

- **`rule/badge-single-component`** — _Do:_ status/colour uses the Pixel **`Badge`**
  with a semantic intent; resolve a status string to an intent in ONE central map
  so colours never drift. _Don't:_ hand-map a status to a colour inline, or build a
  second badge wrapper. **Lint:** review.
- **`rule/badge-size-default`** — _Do:_ always the **default** badge size. _Don't:_
  set a size. **Lint:** review.
- **`rule/tag-gray-only`** — _Do:_ a **`Tag`** is **always gray/neutral**. Colour is
  for badges, not tags. _Don't:_ colour a tag. **Lint:** review.
- **`rule/avatar-circle`** — _Do:_ **`Avatar`** is always a circle. _Don't:_ use a
  square variant. **Lint:** review.
- **`rule/content-list-consistent`** — _Do:_ detail-page key/value pairs use one
  consistent renderer (label + value, vertical or horizontal), aligned and spaced
  the same everywhere. _Don't:_ hand-roll a different key/value row per page.
  **Source:** `docs/patterns/ContentList.md`. **Lint:** review.

## Table — source: the Pixel `Table` component (`/pixel/components/table`)

- **`rule/table-pixel-component`** — _Do:_ build data tables from the Pixel
  **`Table`** family (`Table`, `TableHead`, `TableBody`, `TableRow`,
  `TableHeaderCell`, `TableCell` from `@/components/pixel`). _Don't:_ hand-roll a
  `<table>` with ad-hoc CSS. **Why:** one component keeps every table on the spec
  below. **Lint:** review.
- **`rule/table-header-28`** — _Do:_ the header row is **28px** tall, **12px /
  semibold**, **UPPERCASE**, secondary colour. _Don't:_ use a body-size, mixed-case
  or taller header. **Lint:** review.
- **`rule/table-body-14-regular`** — _Do:_ body cells are **14px regular**,
  **top-aligned**, with **10px** top/bottom padding, and **no bold anywhere**
  (links included). _Don't:_ bold a cell or vertically centre multi-line rows.
  **Why:** every value reads at one weight (`rule/type-14-default`). **Lint:**
  review.
- **`rule/table-numeric-right`** — _Do:_ numeric columns are `align="right"` on
  both the header and the body cell. _Don't:_ left-align numbers. **Lint:** review.
- **`rule/table-rows-static`** — _Do:_ rows are **static** by default; add
  `interactive` only when the whole row is a link/target. _Don't:_ show a
  row-hover/pointer when only a cell inside the row is clickable. **Lint:** review.

## Charts — source: the Pixel `Chart`, `LineChart` and `HeatmapChart` components (`/pixel/components/*-chart`)

- **`rule/chart-one-axis`** — _Do:_ plot measures of one scale on one chart; split
  measures of different scales into two charts. _Don't:_ add a second y axis.
  **Why:** two scales on one plot invite a comparison the data does not support.
  **Lint:** review.
- **`rule/chart-series-colour`** — _Do:_ series take the categorical chart tokens
  (`CHART_SERIES_PALETTE`) in fixed order, so a series keeps its colour when
  another is added or filtered out. _Don't:_ pass hex codes, cycle hues by rank, or
  reuse status colours (success, danger) for a series. **Lint:** review.
- **`rule/chart-legend`** — _Do:_ show a legend from two series up; a single series
  is named by the chart title. Values and labels wear text tokens, never the series
  colour. **Lint:** review.
- **`rule/chart-sequential-one-hue`** — _Do:_ magnitude (a heatmap, an intensity
  scale) is one hue from light to dark, mixed from a single chart token, with a
  min…max legend. _Don't:_ use a rainbow or several hues for one measure. **Lint:**
  review.
- **`rule/chart-heatmap-labels`** — _Do:_ label a heatmap's rows and columns, give
  every cell an accessible name (row, column, value), and thin crowded column
  labels with `columnLabelEvery`. **Lint:** review.

## Surfaces, cards & spacing — source: `docs/patterns/pixel-enterprise-overrides.md`

- **`rule/surface-border-no-shadow`** — _Do:_ cards/boxes use a **1px border**.
  _Don't:_ drop-shadow a surface (an inset focus ring is fine; a genuine floating
  overlay may keep one with a `// pixel-police-allow-shadow` comment). **Why:**
  Enterprise surfaces are flat. **Lint:** pixel-police.
- **`rule/surface-radius-token`** — _Do:_ surface corner radius comes from the
  `--pxl-radius-*` decision tokens. _Don't:_ hardcode a `borderRadius` px. **Lint:**
  review.
- **`rule/form-repeat-no-box`** — _Do:_ repeated field groups inside a form (template
  sections, list rows, line items) sit flat on the page, separated by spacing only.
  _Don't:_ wrap each group in its own bordered / filled / rounded box (a card per
  item), or draw divider lines between the groups. **Why:** boxes inside a form read as nested
  cards and add noise; the owner rejected boxed sections on Meeting templates
  (EVO-749, 2026-11-21). **Lint:** review.

## Drawers — source: `docs/patterns/Drawer.md`

- **`rule/drawer-pixel-component`** — _Do:_ side panels use the Pixel **`Drawer`**
  (+ `DrawerContent/Header/Body/Footer/CloseButton`), right-only, floating. _Don't:_
  hand-roll a Teleport/portal overlay. **Why:** one drawer system (this React lib
  ships a working Drawer, unlike the old Vue build). **Lint:** review.
- **`rule/drawer-close-explicit-only`** — see
  `rule/modal-drawer-close-explicit-only` — a Drawer sets `isCloseOnEsc={false}`
  `isCloseOnOverlayClick={false}` and closes only via ×/Cancel/Apply. **Lint:**
  review.
- **`rule/filter-drawer-footer`** — _Do:_ an "All filters" drawer edits a **local
  draft** and commits to the parent **only on Apply**; footer = **ghost "Reset
  filter"** left, **ghost Cancel + primary Apply** right. _Don't:_ mutate the
  parent's filter state live, disable Apply, or drop Reset. **Lint:** review.

## Empty & feedback — source: `docs/patterns/Toast.md`, `docs/design/reachable-states.md`

- **`rule/empty-state-structure`** — _Do:_ an empty state = illustration + title +
  caption + a **secondary-variant** button. _Don't:_ leave a blank region or a bare
  "No data" line. **Lint:** review.
- **`rule/loading-skeleton`** — _Do:_ first-load placeholders use the Pixel
  **`Skeleton`** (calm/static — no shimmer) or **`Spinner`**; show a small fixed
  number of placeholder rows, then flip to content. _Don't:_ show a spinner over
  blank space indefinitely, or an animated shimmer gradient. **Lint:** review.
- **`rule/toast-use-pixel-toast`** — _Do:_ every toast is the Pixel **`Toast`**,
  mounted once at the app root; variants are the ones the library ships (success /
  error / info). _Don't:_ hand-roll a snackbar `<div>` or pull in another toast
  library. **Lint:** review.
- **`rule/toast-success-only`** — _Do:_ use a toast to confirm **success** or
  surface **neutral info**; the **error** variant is reserved for **system/async
  failures** the user can't fix at a field. _Don't:_ toast a **form/field
  validation** error — those are always **inline** (`rule/form-errors-inline`).
  **Lint:** pixel-police (heuristic) + review.

## Theme, type & tokens — source: `src/components/pixel/AGENTS.md`, `docs/architecture/UI_STANDARDS.md`

- **`rule/table-row-button-4`** — _Do:_ a table row that holds a button or an icon
  button pads its cells **4px** top and bottom (the 36px control sets the row height),
  middle-aligned. _Don't:_ keep the 10px text padding on a row with a button.
  **Why:** owner, 2026-11-09 (Custom connectors). **Lint:** review; the rule lives
  once in `pixel-library.css` (`.pxl-datatable__row:has(.pxl-btn)`).
- **`rule/table-row-two-line-10`** — _Do:_ a table row with a two-line cell (name over
  email, title over caption) keeps **10px** top and bottom padding, middle-aligned, even
  when it holds a button; mark the second line `.pxl-datatable__sub`. Its loading row
  uses `TableSkeleton` with `twoLine` (and `avatar`) so it is the same height.
  _Don't:_ squeeze two lines into the 4px button padding. **Why:** owner, 2026-11-10
  (Users table). **Lint:** review; once in `pixel-library.css` (`:has(.pxl-datatable__sub)`).
- **`rule/table-date-nowrap`** — _Do:_ a date or timestamp cell never wraps
  (`TableCell className="pxl-datatable__td--nowrap"`). _Don't:_ let a timestamp
  like `10 Nov 2026, 09:58` break over two lines while the row has room. **Why:**
  owner, 2026-11-10.
- **`rule/type-scale`** — _Do:_ use only these sizes, each with its line height:
  **h1 24px / 36px**, **h2 20px / 28px**, **h3 16px / 24px**, **body (default) 14px /
  20px**, **small 12px / 16px**, **extra small 10px / 12px** (tiny badges and counts).
  Tokens: `--pxl-type-{h1,h2,h3,body,small,xs}-{size,leading}` in `pixel-library.css`;
  the app's `--text-*` / `--leading-*` point at them. **One h1 per page**: the shell's
  page title is the h1, so a heading inside the page is h2 (20/28), never a second 24px
  heading. **Custom sizes** (not headings, no heading line height): 24px for an
  avatar's letter or a large emoji, and 32 / 36 / 64px for big numbers and initials.
  _Don't:_ use any other size: 13 is 14, 11 is 12, 15 is 16, 8 and 9 are 10, 18 is
  16 (h3), 22 / 26 / 28 are 24 (h1 only when it is the page's one title). Anything else
  goes to the owner first. **Why:** owner, 2026-11-09: "Tidak ada font size lain
  seharusnya selain ini." **Lint:** `src/__tests__/typeScale.test.ts` (fails on any
  other literal size or a mismatched line height).
- **`rule/type-14-default`** — _Do:_ body/default text is **14px / 20px regular**;
  12px / 16px is **small text only** (captions, meta); 10px / 12px only for tiny badges
  and counts. _Don't:_ use 13px. **Lint:** `typeScale.test.ts`.
- **`rule/type-heading-semibold`** — _Do:_ headings **H1 / H2 / H3 are always
  semibold**, paired with the role size (24 / 20 / 16). Body (14) and captions (12)
  stay regular. _Don't:_ render a heading at regular weight. **Why:** headings carry
  hierarchy through weight **and** size. **Lint:** review.
- **`rule/type-no-italic`** — _Do:_ de-emphasize with smaller size + secondary
  color; emphasize with weight. _Don't:_ use **any** italic (`fontStyle: 'italic'`,
  `<i>`, `<em>`). **Lint:** pixel-police.
- **`rule/token-decision-first`** — _Do:_ cross-cutting visual decisions (radius,
  hover, selected, focus, per-variant button states) come from a **`--pxl-*`
  decision token**; to restyle, edit ONE line in the decision block of
  `pixel-library.css`. _Don't:_ reference a raw `--mp-*` value or a literal at a
  call site. **Source:** `src/components/pixel/AGENTS.md`. **Lint:** review.
- **`rule/token-semantic-not-primitive`** — _Do:_ app-level colour uses a
  **semantic** token (`--accent`, `--accent-fill`, the semantic `--mp-colors-*`),
  not a primitive ramp step or a hex. **Source:** `docs/architecture/UI_STANDARDS.md`.
  **Lint:** review (colour literals flagged by `rule/token-no-hardcoded-color`).
- **`rule/no-green-surfaces`** — _Do:_ cards, notices and AI output use neutral
  surfaces or the Pixel status colours; an AI summary or catch-up reads as a
  yellow sticky note (`--note-bg`, `--note-border`, `--note-label-bg`, from
  Pixel yellow.100/200) with the Airene mark. _Don't:_ tint a card, banner or
  text with the brand green (`--accent`, `--accent-soft`, `--accent-border`);
  Mekari Envoy has no green surfaces (owner, 2026-11-02: "low taste"). **Lint:**
  review.
- **`rule/link-textlink`** — _Do:_ every link and inline text action ("View
  thread", "Retry", "Open", "Learn more") looks like the Pixel `TextLink`: colour
  `--mp-colors-text-link` (blue), no background, underline on hover; pressed
  `--pxl-text-link-pressed`. _Don't:_ colour a link with `--accent` (the brand
  green is for selected states only) or give it a tinted/`--accent-soft` chip on
  hover. Pixel has no green link and no highlighted link. **Why:** one link
  colour everywhere is how people recognise what is clickable text (owner,
  2026-11-02). **Lint:** review.
- **`rule/token-no-hardcoded-color`** — _Do:_ colours come from a token. _Don't:_
  hardcode hex/rgb/hsl in styles. **Lint:** pixel-police.
- **`rule/token-no-hardcoded-spacing`** — _Do:_ spacing/sizing from a token.
  _Don't:_ hardcode `px` in inline style objects. **Lint:** pixel-police.
- **`rule/token-pixel3-only`** — _Do:_ import Pixel from `@mekari/pixel3*` only.
  **Lint:** pixel-police.
- **`rule/token-no-raw-html`** — _Do:_ use the Pixel React component; no raw
  `<button>/<input>/<select>/<textarea>`. **Lint:** pixel-police.
- **`rule/pixel-lib-only`** — _Do:_ build UI from `src/components/pixel/`. If a
  needed element has no component there, **STOP and ask the user first** — do not
  invent one inline or pull another UI library. **Source:**
  `src/components/pixel/AGENTS.md`. **Lint:** review.
- **`rule/control-36px-floor`** — _Do:_ interactive controls meet the **36px
  minimum** target size. _Don't:_ ship a sub-36px clickable control. **Source:**
  `docs/architecture/UI_STANDARDS.md`. **Lint:** review.
- **`rule/verify-both-color-modes`** — _Do:_ verify every UI change in **both light
  and dark** modes. _Don't:_ ship having checked one. **Source:**
  `docs/architecture/UI_STANDARDS.md`. **Lint:** review.

## Access & gating — source: `docs/patterns/access-gate.md`

- **`rule/access-gate-rolegate`** — _Do:_ gate a role-restricted control with
  **`<RoleGate can="…">`** and a literal `RoleAction`. _Don't:_ read `isAdmin`,
  compare a role string in a component, or gate on an email / `VITE_*` var. **Why:**
  one gate; ownership/roles come from the server (`useRole`). **Source:**
  `CLAUDE.md` › Role, tenancy and gating. **Lint:** review.
- **`rule/access-settings-route-row`** — _Do:_ a new `/settings` route needs a row
  in `src/config/settingsRoutes.ts` (the nav and the `<Outlet/>` both read it; an
  unclassified path is `hide`). _Don't:_ add a settings surface without its access
  row. **Lint:** review.

## Copy & terminology — source: uxw-mekari, `.claude/skills/pixel-guardian/references/uxw-copy-library.md`

- **`rule/copy-uxw-library`** — _Do:_ all user-facing copy (buttons, titles,
  errors, toasts, empty states) follows the **UXW copy library** — sentence case,
  the sanctioned phrasing. Consult it before writing any string. _Don't:_ invent
  ad-hoc wording. **Lint:** review.
- **`rule/copy-add-noun-only`** — _Do:_ a create button reads **"New <entity>"**
  with the Pixel `add` glyph as its `leftIcon` — never a literal "+" in the text.
  _Don't:_ type a "+" character or use "baru"/"Add new" inconsistently. **Lint:**
  review.
- **`rule/copy-number-not-id`** — _Do:_ label identifiers **"… number"**. _Don't:_
  "… ID" in a user-facing label. **Lint:** review.
- **`rule/no-page-description-subtitle`** — _Do:_ a page/section shows its **title**
  and goes straight to content. _Don't:_ add a "this page lets you…" subtitle under
  the title. Inline helper text tied to a specific field is fine. **Why:** the title
  - content already say what the page is. **Lint:** review.

---

## Adding a rule

When a recurring "always wrong" case has no rule: add it here (Do/Don't + Why +
Lint), wire a `pixel-police` check if it's grep-able (`.claude/scripts/pixel-police.sh`),
and link it from the relevant `docs/patterns/*` doc. Don't silently deviate in one
file — change the registry so every agent resolves the same way.
