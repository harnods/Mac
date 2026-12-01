# Pixel React component library — agent & contributor guide

The single source of truth for UI in **ai-gateway-fe**. A React port of Mekari
Pixel 3 (DT 2.4 Enterprise). Import everything from the barrel:

```ts
import { Button, Modal, ModalContent /* … */ } from '@/components/pixel';
// (path: src/components/pixel — see index.ts for the full export list)
```

## Golden rules (read before writing any UI)

1. **Use these components. Never hand-roll UI or ad-hoc CSS.** If a needed
   element has no component here, **STOP and ask the user first** — do not
   invent one inline.
2. **Never hardcode style values.** All cross-cutting decisions live as
   `--pxl-*` decision tokens (see below). Reference those, never a raw
   `--mp-*` token or a literal, in component styles.
3. **Change once → applies everywhere.** To restyle a decision (radius, hover,
   selected colour…) edit ONE line in the decision block, never call sites.
4. **Cancel is always `variant="ghost"`** (rule/btn-cancel-ghost). Modal/Drawer
   footers put actions in `<ButtonGroup footer>`.
5. **Six font sizes, each with its line height, nothing else** (rule/type-scale):
   h1 24/36 · h2 20/28 · h3 16/24 · body 14/20 · small 12/16 · extra small 10/12.
   Use the `--pxl-type-*` tokens. One h1 per page (the shell's title); headings
   inside a page are h2. Custom sizes only for big numbers/faces (24 non-heading,
   32/36/64). `typeScale.test.ts` fails the build on any other size.

## Decision tokens — the single source of truth

Defined in the `:root` block at the TOP of `pixel-library.css` (30 tokens).
Examples:

| Decision             | Token                                                                                                               | Change this to…                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Control shape        | `--pxl-control-radius` (999px)                                                                                      | `6px` → every button/control squares |
| Surface radius       | `--pxl-radius-md`                                                                                                   | resize cards/modals/menus/fields     |
| Hover (generic)      | `--pxl-interactive-hover-bg`                                                                                        | restyle hover on rows/tabs/controls  |
| Selected border/text | `--pxl-selected-border`, `--pxl-selected-text`                                                                      | tabs/tags/options/segmented/stepper  |
| Button intents       | `--pxl-btn-{primary,secondary,ghost,danger,tertiary}-{hover,active}-bg`, `--pxl-btn-danger-subtle-{bg,fg,hover-bg}` | per-variant states                   |
| Focus ring colour    | `--pxl-focus-ring-color`                                                                                            | all focus rings                      |
| Type scale           | `--pxl-type-{h1,h2,h3,body,small,xs}-{size,leading}` (24/36, 20/28, 16/24, 14/20, 12/16, 10/12)                     | the only sizes; never another value  |

Radius applied library-wide (72 refs); interactive states library-wide (50 refs).

## Styling constraint (why some CSS is `css()` and some is plain)

`index.css` (the app's own file) is **entirely unlayered**, so its resets
(`* {margin,padding:0}`, `h2 {…}`, `button {…}`, `--mp-radii-full:50%`) beat
Panda's layered `css()` output. So components use `css()`
(`@mekari/pixel3-styled-system/css`) for reset-safe layout, and plain
`.pxl-*` rules in `pixel-library.css` (unlayered) for padding/typography/colour.
This is deliberate — see `Button.tsx` header. Do not move padding/colour into
`css()`; it will be silently zeroed by the reset.

## Component inventory

- **Layout:** `BaseLayout` — the standard page shell (header + sidebars + content/page-title + stage). Compose it from the Patterns below; fill the stage with page content.
- **Patterns** (composed, product-level, in `patterns/`): `HeaderBar` (logo · search · actions · user; Envoy omits action icons — pass `ERP_HEADER_ACTIONS` for the ERP variant), `Sidebar` (3 variants: L1 expanded / L1 rail / L1 rail + L2 submenu; composes `SidebarNavLevel1` + `SidebarNavLevel2`), `PageTitle` (parent with actions, or child with `breadcrumb`).
- **Actions:** `Button`, `ButtonGroup`
- **Overlays:** `Modal` (`ModalContent`/`ModalHeader`/`ModalBody`/`ModalFooter`/`ModalCloseButton`), `Drawer` (same sub-parts; right-only, floating), `Popover`, `Tooltip` (always a pill — rule/tooltip-pill), `Tour`, `Coachmark` (one-step Tour: a hint anchored to one control, no overlay; bottom sheet on narrow screens), `Toast`
- **Forms & input:** `Input`, `Textarea`, `Select`, `Autocomplete`, `Checkbox`, `Radio`, `Toggle`, `FormControl`, `InputTag`, `SegmentedControl`, `Dropzone`, `Upload`
- **Data display:** `Badge`, `Tag`, `Avatar`, `Chart`, `LineChart`, `HeatmapChart`, `Timeline`, `Stepper`, `Progress`, `Accordion`, `Carousel`, `Divider`, `Skeleton`, `Spinner`
- **Navigation:** `Tabs`
- **Typography:** `Text`, `TextLink`
- **Feedback:** `Banner`, `Broadcast`
- **Icons:** import every icon from `icons/` (`src/components/pixel/icons`, Lucide names, Pixel glyphs at 20/24px — rule/icon-pixel-library; never `lucide-react` directly), `Icon` (sizes any glyph sm 20 / md 24), `AireneBrandIcon`. Pixel design-system icons render from the CDN via `PIXEL_ICON_CDN` (`src/data/pixelIcons.ts`) — see `ModalCloseButton` for the mask technique.
- **Library-internal (not for FE pages):** `PixelDetailLayout`, `PixelAnatomy`, `PixelUsageRules`, `PixelSourceCode`, `PixelIconGallery`

Props: see **[COMPONENTS.md](./COMPONENTS.md)** — an auto-generated manifest of
every component's props (name + type), including which accept native element
attributes. Types are also exported from `index.ts`; live docs + examples at
`/pixel/components/<name>` (the Pixel portal).

Regenerate the manifest after adding/changing a component's props (the
extractor scans `export interface *Props` / `type SharedProps` blocks).

## Verifying Pixel spec

Confirm props/anatomy against the design system with the MCP tool
`get-component("<Name>")` and `get-icon-name("<query>")` before finalizing a
component. `docs.mekari.design` is the source of truth for the spec.
