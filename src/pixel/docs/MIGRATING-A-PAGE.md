# Migrating a page to Pixel

The checklist every back-office page follows. The result must use **only** the
design system in `src/pixel` and must keep **every behaviour** of the page.

## Read first

1. `src/pixel/README.md` — what lives where.
2. `src/pixel/AGENTS.md` and `src/pixel/COMPONENTS.md` — library rules and every prop.
3. `src/pixel/docs/RULES.md` — the `rule/*` registry. A rule beats your instinct.
4. `src/pixel/docs/reachable-states.md` — design every state, not just the happy one.
5. Pattern docs in `src/pixel/docs/patterns/` for the page type:
   `index-page-format.md` + `ErpTablePage.md` + `ErpFilterBar.md` (lists),
   `details-page-format.md` (§ C master data: items, crew, suppliers, recipes…;
   the transaction layout for purchases, sales, prep orders, stock counts, orders),
   `Form.md` (create/edit), `page-title-bar.md`, `Modal.md`, `Drawer.md`,
   `Button.md`, `Toast.md`, `ErpStatusBadge.md`.

Reference pages already done — copy their structure:

- List: `src/app/(app)/inventory/[itemType]/page.tsx`,
  `src/components/inventory/{items-filter,item-bulk-table,item-table-row}.tsx`
- Detail title bar: `src/app/(app)/inventory/[itemType]/[id]/page.tsx`,
  `src/components/inventory/item-detail-actions.tsx`
- Form page wrapper: `src/app/(app)/inventory/[itemType]/new/page.tsx`
- Modals: `src/components/inventory/{item-delete-dialog,quick-adjust-dialog}.tsx`,
  `src/components/purchasing/add-supplier-dialog.tsx`
- The Pixel reference app (read only): `~/envoy-prod/ai-gateway-fe/src`
  (e.g. `components/settings/PeoplePanel.tsx`, `pages/pixel-components/*`).

## Rules

**Page.** Every `page.tsx` returns `<Page>` from `@/pixel` as its root — early
returns too (no access → `Page` + `EmptyState`; missing record → `notFound()`).
The title is the page's only h1; the title bar is never inside the stage. No
back buttons: child pages pass `breadcrumb` (parents only — never repeat the
title as the last crumb). Title-bar actions: secondary → primary, one primary.

**Only Pixel.** In the files you migrate:
- no imports from `@/components/ui/*` (dialog, select, input, table, badge,
  dropdown-menu, tooltip, popover, sheet, command, switch, label, card,
  separator, skeleton, avatar, textarea, pagination-bar, page-size-menu,
  detail-list, detail-actions-menu, clickable-table-row, collapsible-section,
  page-breadcrumb, deleted-item-badge, input-group, password-input, …);
- no `lucide-react` — icons from `@/pixel/icons` (same names; check
  `src/pixel/icons/index.ts`);
- no raw `<button>`, `<input>`, `<select>`, `<textarea>`;
- no Tailwind `className`s and no hand-written CSS. Layout is inline `style`
  with tokens only (`var(--mp-spacing-*)`, never a hex or a `"12px"` string),
  as the patterns do. Library classes (`pxl-datatable__select`, …) are fine.
- text through `Text` (sizes `h1 h2 h3 body body-small label label-small`),
  links through `TextLink` or `Button variant="textLink"` / `href`.

Map: Dialog → `Modal` (+ `ModalContent/Header/Body/Footer`, `ModalCloseButton`,
footer `ButtonGroup footer`); Sheet → `Drawer`; DropdownMenu → `Popover` /
`RowActions` / `ActionsMenu`; Select → `Select` (static) or `Autocomplete`
(searchable); type-to-create pickers keep their logic on `ComboboxTrigger`;
Input → `Input`; Textarea → `Textarea`; Switch → `Toggle`; checkbox → `Checkbox`;
radio → `Radio`; tabs → `Tabs`; segmented toggles → `SegmentedControl`; chips →
`Tag` (gray only); status → `Badge color={badgeColor(status)}` (add a missing
status to `src/pixel/status.ts`, nowhere else); avatar → `Avatar` (circle);
tooltip → `Tooltip`; skeleton → `Skeleton` / `TableSkeleton`; key/value → `InfoList`
(`ContentList` horizontal); delete confirm → `DeleteConfirmModal`; quantities →
`@/components/shared/{qty,item-qty,qty-text}`; decimal fields → `Input
inputMode="decimal"` + `cleanDecimal` from `@/components/shared/decimal`;
dates → `DatePicker` (value/onChange as YYYY-MM-DD; never a native `type="date"`).

**Lists** (`index-page-format.md`): `FilterBar` (left: max 2 `UrlFilterSelect`,
placeholder = filter name, no "All …" option; right: `ColumnsMenu` if the table
has optional columns, then `UrlSearchInput`), then the Pixel `Table`
(`TableHead/TableBody/TableRow/TableHeaderCell/TableCell`), then `UrlPagination`
for server-paginated lists (`parsePageSize` from `@/pixel`). Numeric columns
`align="right"` on header and cell. `TableRow interactive` only when the whole
row navigates (cells with controls stop propagation). Bulk select: the
`Checkbox` is part of the first cell, never a column of its own
(`TableSelectLead control={<Checkbox …/>}` in the first header cell and each
row's first cell; `align="top"` for two-line content), and the header row
swapped for `TableBulkBar` with a `size="sm"` secondary "Bulk actions" Popover.
Row menu: `RowActions` with "View details" first, destructive last. Dates
`className="pxl-datatable__td--nowrap"`; two-line cells mark the second line
with `pxl-datatable__sub`. Empty: `EmptyState` — first run "No {entities}" /
"{Entities} will appear here." / secondary "New {entity}"; filtered: `inline`,
"No results found" + secondary "Clear all filters" (`href` = the bare list path).

**Detail** (`details-page-format.md`): breadcrumb = the list; title = the record;
`titleAdornment` = status `Badge variant="additionalInformation"` (solid; tables keep the default `tableStatus` look); `actions` = `ActionsMenu` (Edit, status
changes, Delete last → `DeleteConfirmModal`). Body: `DetailBody` →
`DetailSection` (h2) → `InfoList` rows; related records in `Tabs` with Pixel
tables. Transaction records follow the transaction layout (summary grid, line
items table, totals).

**Forms** (`Form.md`): `FormLayout` (6 of 12 columns) → `FormSection` →
`FormControl` per field (label; no placeholder in text inputs; `isRequired`;
`maxLength` + `valueLength` counters on capped fields) → `FormActions` with
ghost "Cancel" then primary "Save" (create) / "Save changes" (edit). Fields
stack; `FormRow` only where two fields already sat side by side. Validation and
server errors **inline** (`isInvalid` + `errorMessage`; a danger `Banner` at the
top for a server error) — never a toast, never a disabled button
(`isLoading` while submitting is the only disable).

**Buttons.** One `Button`. Only "New {entity}" carries an icon
(`leftIcon={<Plus size={20} aria-hidden="true" />}`). Cancel/Close/Back is
`ghost`. Icon-only: `iconOnly` + `<Icon size="sm">` + `aria-label` + `Tooltip`.
Navigation: `href` (never a Link inside a button). `danger` always opens a
confirm. No `size="sm"` outside a bulk bar.

**Toasts.** `toast` from `@/pixel`: success after save/delete; `toast.error`
only for a failure with no field to show it next to, marked
`// pixel-police-allow-toast-error`.

**Behaviour stays.** Same server actions, queries, permissions, URL params,
realtime subscriptions, redirects and revalidation. Don't edit
`src/app/actions`, `src/lib`, the database, `src/pixel/**` (except additions to
`status.ts`), `src/components/shell`, `src/components/ui` or `scripts/`.

## Check before you call it done

```
npx tsc --noEmit -p .
npx eslint <your files>
bash scripts/pixel-check.sh <your .tsx files>
grep -nE '@/components/ui/|lucide-react|<(button|input|select|textarea)\b|className="[^p]' <your files>
```

The grep should come back empty; list any exception with its reason.
