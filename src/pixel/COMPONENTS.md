# Component props manifest

Auto-generated from source. Prop names + types per component; interfaces that
`extends Omit<HTMLxAttributes>` also accept that native element's attributes.

## Accordion

**AccordionItem**

| prop           | type        |
| -------------- | ----------- |
| `value`        | `string`    |
| `title`        | `ReactNode` |
| `description?` | `ReactNode` |
| `content`      | `ReactNode` |
| `isDisabled?`  | `boolean`   |

**AccordionProps**

| prop                 | type                    |
| -------------------- | ----------------------- |
| `items`              | `AccordionItem[]`       |
| `allowMultiple?`     | `boolean`               |
| `defaultOpenValues?` | `string[]`              |
| `headingLevel?`      | `2 \| 3 \| 4 \| 5 \| 6` |
| `className?`         | `string`                |

## Autocomplete

**AutocompleteOption**

| prop          | type      |
| ------------- | --------- |
| `label`       | `string`  |
| `value`       | `string`  |
| `isDisabled?` | `boolean` |

**AutocompleteProps**

| prop            | type                              |
| --------------- | --------------------------------- |
| `options`       | `AutocompleteOption[]`            |
| `value`         | `string \| null`                  |
| `onChange`      | `(value: string \| null) => void` |
| `placeholder?`  | `ReactNode`                       |
| `isSearchable?` | `boolean`                         |
| `isClearable?`  | `boolean`                         |
| `isDisabled?`   | `boolean`                         |
| `isInvalid?`    | `boolean`                         |
| `isFullWidth?`  | `boolean`                         |
| `emptyText?`    | `string`                          |
| `className?`    | `string`                          |

## Avatar

- type `AvatarVariant` = `'circle' | 'square'`
- type `AvatarSize` = `'sm' | 'md' | 'lg' | 'xl'`

**AvatarProps**

| prop         | type            |
| ------------ | --------------- |
| `src?`       | `string`        |
| `alt?`       | `string`        |
| `fallback?`  | `string`        |
| `icon?`      | `ReactNode`     |
| `variant?`   | `AvatarVariant` |
| `color?`     | `AvatarColor`   |
| `size?`      | `AvatarSize`    |
| `className?` | `string`        |

## AvatarGroup

Port of `MpAvatarGroup`: overlapping avatars in a row (spacing -2). No `max` or "+N": every child shows.

**AvatarGroupProps**

| prop         | type        |
| ------------ | ----------- |
| `children`   | `ReactNode` |
| `label?`     | `string`    |
| `className?` | `string`    |

## Badge

- type `BadgeVariant` = `'solid' | 'subtle' | 'indicator'`
- type `BadgeColor` = `'information' | 'completed' | 'warning' | 'critical' | 'announcement'`

**BadgeProps**

| prop         | type           |
| ------------ | -------------- |
| `variant?`   | `BadgeVariant` |
| `color?`     | `BadgeColor`   |
| `className?` | `string`       |
| `children?`  | `ReactNode`    |

## Banner

- type `BannerVariant` = `'info' | 'success' | 'danger' | 'warning'`

**BannerProps**

| prop       | type            |
| ---------- | --------------- |
| `variant?` | `BannerVariant` |
| `title?`   | `ReactNode`     |
| `icon?`    | `boolean`       |
| `onClose?` | `() => void`    |
| `children` | `ReactNode`     |

## Broadcast

- type `BroadcastVariant` = `'announcement' | 'information' | 'important' | 'critical'`

**BroadcastProps**

| prop           | type               |
| -------------- | ------------------ |
| `variant?`     | `BroadcastVariant` |
| `children?`    | `ReactNode`        |
| `linkLabel?`   | `ReactNode`        |
| `onLinkClick?` | `() => void`       |
| `onClose?`     | `() => void`       |

## Button

- type `ButtonVariant` = `'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSubtle' | 'dangerOutline' | 'tertiary' | 'textLink'` — `dangerSubtle` is the soft destructive intent (danger-tinted fill, danger text), still confirm-first like `danger`; `dangerOutline` is a secondary-weight destructive action (white fill, danger text and border, e.g. "Delete widget" at the foot of a settings tab), also confirm-first and icon-free
- type `ButtonSize` = `'sm' | 'md'`
- type `PixelButtonProps` = `ButtonAsButton | ButtonAsAnchor`

**SharedProps**

| prop           | type            |
| -------------- | --------------- |
| `variant?`     | `ButtonVariant` |
| `size?`        | `ButtonSize`    |
| `isDisabled?`  | `boolean`       |
| `isLoading?`   | `boolean`       |
| `isFullWidth?` | `boolean`       |
| `isRounded?`   | `boolean`       |
| `leftIcon?`    | `ReactNode`     |
| `rightIcon?`   | `ReactNode`     |
| `children?`    | `ReactNode`     |

## ButtonGroup

**ButtonGroupProps**

| prop       | type        |
| ---------- | ----------- |
| `isSplit?` | `boolean`   |
| `footer?`  | `boolean`   |
| `children` | `ReactNode` |

## Carousel

**CarouselProps**

| prop             | type                      |
| ---------------- | ------------------------- |
| `slides`         | `ReactNode[]`             |
| `index?`         | `number`                  |
| `onIndexChange?` | `(index: number) => void` |
| `className?`     | `string`                  |

## Chart

**ChartProps**

| prop      | type           |
| --------- | -------------- |
| `title?`  | `ReactNode`    |
| `data`    | `ChartDatum[]` |
| `height?` | `number`       |

## LineChart

A time series in the Chart chrome. Series colours come from `CHART_SERIES_PALETTE`
in fixed order; one axis only (rule/chart-one-axis); a legend from two series up
(rule/chart-legend). Hover or arrow keys move the crosshair tooltip.

**LineChartSeries**

| prop     | type       |
| -------- | ---------- |
| `name`   | `string`   |
| `values` | `number[]` |
| `color?` | `string`   |

**LineChartProps**

| prop           | type                        |
| -------------- | --------------------------- |
| `title?`       | `ReactNode`                 |
| `labels`       | `string[]`                  |
| `series`       | `LineChartSeries[]`         |
| `height?`      | `number`                    |
| `formatValue?` | `(value: number) => string` |
| `ariaLabel?`   | `string`                    |

## HeatmapChart

Rows × columns of intensity in the Chart chrome: one hue, light to dark, mixed from
a single chart token (rule/chart-sequential-one-hue), min…max legend, every cell
named for assistive tech (rule/chart-heatmap-labels).

**HeatmapCell**

| prop     | type     |
| -------- | -------- |
| `row`    | `number` |
| `column` | `number` |
| `value`  | `number` |

**HeatmapChartProps**

| prop                | type                        |
| ------------------- | --------------------------- |
| `title?`            | `ReactNode`                 |
| `rows`              | `string[]`                  |
| `columns`           | `string[]`                  |
| `cells`             | `HeatmapCell[]`             |
| `unit?`             | `string`                    |
| `columnLabelEvery?` | `number`                    |
| `color?`            | `string`                    |
| `formatValue?`      | `(value: number) => string` |
| `ariaLabel?`        | `string`                    |

## Checkbox

**CheckboxProps** — also accepts native `<input>` attributes

| prop               | type        |
| ------------------ | ----------- |
| `label?`           | `ReactNode` |
| `description?`     | `ReactNode` |
| `isIndeterminate?` | `boolean`   |
| `isInvalid?`       | `boolean`   |

## Coachmark

**CoachmarkAction**

| prop      | type         |
| --------- | ------------ |
| `label`   | `string`     |
| `onClick` | `() => void` |

**CoachmarkProps**

| prop               | type                               |
| ------------------ | ---------------------------------- |
| `isOpen`           | `boolean`                          |
| `anchor`           | `HTMLElement \| null`              |
| `title?`           | `ReactNode`                        |
| `children`         | `ReactNode`                        |
| `primaryAction?`   | `CoachmarkAction`                  |
| `secondaryAction?` | `CoachmarkAction`                  |
| `step?`            | `{ index: number; total: number }` |
| `tone?`            | `'default' \| 'dark'`              |
| `onDismiss`        | `() => void`                       |
| `onNever?`         | `() => void`                       |
| `neverLabel?`      | `string`                           |
| `placement?`       | `'top' \| 'bottom'`                |
| `sheetBelow?`      | `number`                           |
| `className?`       | `string`                           |

## Divider

- type `DividerOrientation` = `'horizontal' | 'vertical'`

**DividerProps**

| prop           | type                 |
| -------------- | -------------------- |
| `orientation?` | `DividerOrientation` |
| `label?`       | `ReactNode`          |
| `className?`   | `string`             |

## Drawer

- type `DrawerSize` = `'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'`

**DrawerProps**

| prop                     | type         |
| ------------------------ | ------------ |
| `isOpen`                 | `boolean`    |
| `onClose`                | `() => void` |
| `size?`                  | `DrawerSize` |
| `isCloseOnEsc?`          | `boolean`    |
| `isCloseOnOverlayClick?` | `boolean`    |
| `'aria-labelledby'?`     | `string`     |
| `children`               | `ReactNode`  |

## Dropzone

**DropzoneProps**

| prop              | type                                    |
| ----------------- | --------------------------------------- |
| `onFilesSelected` | `(files: File[]) => void`               |
| `accept?`         | `string`                                |
| `multiple?`       | `boolean`                               |
| `isDisabled?`     | `boolean`                               |
| `isInvalid?`      | `boolean`                               |
| `preview?`        | `{ url: string; name: string } \| null` |
| `onClearPreview?` | `() => void`                            |
| `placeholder?`    | `ReactNode`                             |

## FormControl

**FormControlProps**

| prop            | type        |
| --------------- | ----------- |
| `label?`        | `ReactNode` |
| `labelIcon?`    | `ReactNode` |
| `isRequired?`   | `boolean`   |
| `helpText?`     | `ReactNode` |
| `errorMessage?` | `ReactNode` |
| `isInvalid?`    | `boolean`   |
| `htmlFor?`      | `string`    |
| `maxLength?`    | `number`    |
| `valueLength?`  | `number`    |
| `children?`     | `ReactNode` |

## Icon

- type `IconSize` = `'sm' | 'md'`

**IconProps**

| prop         | type                                                  |
| ------------ | ----------------------------------------------------- |
| `children`   | `ReactElement<{ size?: number; className?: string }>` |
| `size?`      | `IconSize`                                            |
| `className?` | `string`                                              |

## Input

- type `InputVariant` = `'default' | 'search'`

**InputProps** — also accepts native `<input>` attributes

| prop                  | type           |
| --------------------- | -------------- |
| `variant?`            | `InputVariant` |
| `isInvalid?`          | `boolean`      |
| `isFullWidth?`        | `boolean`      |
| `prefix?`             | `ReactNode`    |
| `suffix?`             | `ReactNode`    |
| `hasAddonBackground?` | `boolean`      |
| `leftIcon?`           | `ReactNode`    |
| `rightIcon?`          | `ReactNode`    |
| `isClearable?`        | `boolean`      |
| `onClear?`            | `() => void`   |

## InputTag

**InputTagProps**

| prop           | type                                                                                 |
| -------------- | ------------------------------------------------------------------------------------ |
| `value`        | `string[]`                                                                           |
| `onChange`     | `(value: string[]) => void`                                                          |
| `placeholder?` | `string`                                                                             |
| `isDisabled?`  | `boolean`                                                                            |
| `isInvalid?`   | `boolean`                                                                            |
| `className?`   | `string`                                                                             |
| `id?`          | `string`                                                                             |
| `aria-label?`  | `string`                                                                             |
| `tagSize?`     | `'sm' \| 'md'` (default `sm`; `md` draws each entry as a Pixel `Tag` at normal size) |

## Modal

- type `ModalSize` = `'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'`

**ModalProps**

| prop                     | type         |
| ------------------------ | ------------ |
| `isOpen`                 | `boolean`    |
| `onClose`                | `() => void` |
| `size?`                  | `ModalSize`  |
| `isCloseOnEsc?`          | `boolean`    |
| `isCloseOnOverlayClick?` | `boolean`    |
| `children`               | `ReactNode`  |

## Popover

**PopoverListItemProps** — also accepts native `<button>` attributes

| prop        | type        |
| ----------- | ----------- |
| `isActive?` | `boolean`   |
| `children?` | `ReactNode` |

**PopoverProps**

| prop         | type                             |
| ------------ | -------------------------------- |
| `isOpen`     | `boolean`                        |
| `onClose`    | `() => void`                     |
| `trigger`    | `ReactNode`                      |
| `children?`  | `ReactNode`                      |
| `placement?` | `'bottom-start' \| 'bottom-end'` |

## Progress

- type `ProgressVariant` = `'linear' | 'circular'`
- type `ProgressSize` = `'sm' | 'md'`
- type `ProgressColor` = `'brand' | 'success' | 'warning' | 'danger'`

**ProgressProps**

| prop         | type              |
| ------------ | ----------------- |
| `value`      | `number`          |
| `variant?`   | `ProgressVariant` |
| `size?`      | `ProgressSize`    |
| `color?`     | `ProgressColor`   |
| `className?` | `string`          |

## Radio

**RadioProps** — also accepts native `<input>` attributes

| prop           | type        |
| -------------- | ----------- |
| `label?`       | `ReactNode` |
| `description?` | `ReactNode` |
| `isInvalid?`   | `boolean`   |

## SegmentedControl

**SegmentedControlOption**

| prop            | type        |
| --------------- | ----------- |
| `value`         | `string`    |
| `label?`        | `ReactNode` |
| `ariaLabel?`    | `string`    |
| `icon?`         | `ReactNode` |
| `iconSelected?` | `ReactNode` |
| `isDisabled?`   | `boolean`   |

**SegmentedControlProps**

| prop         | type                       |
| ------------ | -------------------------- |
| `name`       | `string`                   |
| `options`    | `SegmentedControlOption[]` |
| `value`      | `string`                   |
| `onChange`   | `(value: string) => void`  |
| `className?` | `string`                   |

## Select

- type `SelectSize` = `'sm' | 'md'`

**SelectOption**

| prop          | type      |
| ------------- | --------- |
| `value`       | `string`  |
| `label`       | `string`  |
| `isDisabled?` | `boolean` |

**SelectProps** — also accepts native `<select>` attributes

| prop           | type             |
| -------------- | ---------------- |
| `size?`        | `SelectSize`     |
| `isInvalid?`   | `boolean`        |
| `isFullWidth?` | `boolean`        |
| `options`      | `SelectOption[]` |
| `placeholder?` | `ReactNode`      |

## Skeleton

Static only — no animation, no color/isAnimated prop (rule/skeleton-no-animation).
Compose ≤3 mixed-width lines per card (rule/skeleton-max-3) and 3 rows in a table
(rule/skeleton-table-3-rows).

**SkeletonProps**

| prop            | type                            |
| --------------- | ------------------------------- |
| `isLoading?`    | `boolean`                       |
| `width?`        | `CSSProperties['width']`        |
| `height?`       | `CSSProperties['height']`       |
| `borderRadius?` | `CSSProperties['borderRadius']` |
| `className?`    | `string`                        |
| `children?`     | `ReactNode`                     |

## Spinner

- type `SpinnerSize` = `'sm' | 'md'`

**SpinnerProps**

| prop     | type          |
| -------- | ------------- |
| `size?`  | `SpinnerSize` |
| `color?` | `string`      |
| `label?` | `string`      |

## Stepper

- type `StepState` = `'active' | 'inactive' | 'completed'`

**StepperStep**

| prop     | type               |
| -------- | ------------------ |
| `label?` | `string \| number` |
| `title?` | `string`           |
| `state?` | `StepState`        |

**StepperProps**

| prop          | type                      |
| ------------- | ------------------------- |
| `steps`       | `number \| StepperStep[]` |
| `activeStep?` | `number`                  |

**NormalizedStep**

| prop    | type               |
| ------- | ------------------ |
| `index` | `number`           |
| `label` | `string \| number` |
| `title` | `string`           |
| `state` | `StepState`        |

## Tabs

**TabItem**

| prop          | type        |
| ------------- | ----------- |
| `value`       | `string`    |
| `label`       | `ReactNode` |
| `isDisabled?` | `boolean`   |

**TabsProps**

| prop         | type                      |
| ------------ | ------------------------- |
| `items`      | `TabItem[]`               |
| `value`      | `string`                  |
| `onChange`   | `(value: string) => void` |
| `hasBorder?` | `boolean`                 |
| `className?` | `string`                  |

## Tag

- type `TagVariant` = `'gray' | 'red'`
- type `TagSize` = `'sm' | 'md'`

**TagProps**

| prop          | type         |
| ------------- | ------------ |
| `variant?`    | `TagVariant` |
| `size?`       | `TagSize`    |
| `onClose?`    | `() => void` |
| `closeLabel?` | `string`     |
| `className?`  | `string`     |
| `children?`   | `ReactNode`  |

## Table

- type `TableAlign` = `'left' | 'right' | 'center'`
- Compose: `Table` > `TableHead`/`TableBody` > `TableRow` > `TableHeaderCell`/`TableCell`.
- Header is 28px/12px semibold uppercase; body cells are 14px regular, top-aligned,
  10px vertical padding, no bold. `Table` owns the horizontal scroll container.

**TableProps** — also accepts native `<table>` attributes; **TableRowProps** adds
`interactive?: boolean` (whole-row target); **TableHeaderCellProps** /
**TableCellProps** add `align?: TableAlign` (numeric → `"right"`).

| component         | element   | key props      |
| ----------------- | --------- | -------------- |
| `Table`           | `<table>` | (native)       |
| `TableHead`       | `<thead>` | (native)       |
| `TableBody`       | `<tbody>` | (native)       |
| `TableRow`        | `<tr>`    | `interactive?` |
| `TableHeaderCell` | `<th>`    | `align?`       |
| `TableCell`       | `<td>`    | `align?`       |

## Text

- type `TextWeight` = `'regular' | 'semiBold'`

**TextProps**

| prop        | type          |
| ----------- | ------------- |
| `as?`       | `ElementType` |
| `size?`     | `TextSize`    |
| `weight?`   | `TextWeight`  |
| `isStrike?` | `boolean`     |
| `isLink?`   | `boolean`     |
| `children?` | `ReactNode`   |

## TextLink

- type `TextLinkVariant` = `'primary' | 'secondary' | 'danger'`

**TextLinkProps** — also accepts native `<a>` attributes

| prop          | type              |
| ------------- | ----------------- |
| `variant?`    | `TextLinkVariant` |
| `isDisabled?` | `boolean`         |
| `children?`   | `ReactNode`       |

## Textarea

**TextareaProps** — also accepts native `<textarea>` attributes

| prop           | type        |
| -------------- | ----------- |
| `isInvalid?`   | `boolean`   |
| `isFullWidth?` | `boolean`   |
| `footer?`      | `ReactNode` |

## Timeline

**TimelineProps**

| prop         | type                 |
| ------------ | -------------------- |
| `items`      | `TimelineItemData[]` |
| `className?` | `string`             |

## Toast

- type `ToastVariant` = `'success' | 'error' | 'greeting'`

**ToastProps**

| prop         | type           |
| ------------ | -------------- |
| `variant?`   | `ToastVariant` |
| `children?`  | `ReactNode`    |
| `className?` | `string`       |

## Toggle

**ToggleProps** — also accepts native `<input>` attributes

| prop           | type        |
| -------------- | ----------- |
| `label?`       | `ReactNode` |
| `description?` | `ReactNode` |
| `isInvalid?`   | `boolean`   |

## Tooltip

- type `TooltipPlacement` = `'top' | 'bottom' | 'left' | 'right'`

**TooltipProps**

| prop                  | type               |
| --------------------- | ------------------ |
| `content`             | `ReactNode`        |
| `placement?`          | `TooltipPlacement` |
| `children`            | `ReactElement<{`   |
| `'aria-describedby'?` | `string`           |
| `onMouseEnter?`       | `() => void`       |
| `onMouseLeave?`       | `() => void`       |
| `onFocus?`            | `() => void`       |
| `onBlur?`             | `() => void`       |

## Tour

**TourStep**

| prop             | type        |
| ---------------- | ----------- |
| `targetSelector` | `string`    |
| `title`          | `ReactNode` |
| `content`        | `ReactNode` |

**TourProps**

| prop          | type         |
| ------------- | ------------ |
| `steps`       | `TourStep[]` |
| `currentStep` | `number`     |
| `onNext`      | `() => void` |
| `onPrev`      | `() => void` |
| `onClose`     | `() => void` |

## Upload

- type `UploadListItemStatus` = `'success' | 'error' | 'loading'`
- type `UploadFileType` = `'pdf' | 'image' | 'doc' | 'sheet' | 'zip' | 'file'`

**UploadProps**

| prop              | type                      |
| ----------------- | ------------------------- |
| `onFilesSelected` | `(files: File[]) => void` |
| `onClear?`        | `() => void`              |
| `fileName?`       | `string`                  |
| `accept?`         | `string`                  |
| `isMultiple?`     | `boolean`                 |
| `isLoading?`      | `boolean`                 |
| `isDisabled?`     | `boolean`                 |
| `isInvalid?`      | `boolean`                 |
| `isFullWidth?`    | `boolean`                 |
| `placeholder?`    | `string`                  |
| `loadingText?`    | `string`                  |
| `buttonText?`     | `string`                  |
| `className?`      | `string`                  |

**UploadListItemProps**

| prop                  | type                   |
| --------------------- | ---------------------- |
| `title`               | `string`               |
| `subtitle?`           | `ReactNode`            |
| `status?`             | `UploadListItemStatus` |
| `fileType?`           | `UploadFileType`       |
| `isShowRemoveButton?` | `boolean`              |
| `isShowCancelButton?` | `boolean`              |
| `onDownload?`         | `() => void`           |
| `onRemove?`           | `() => void`           |
| `onCancel?`           | `() => void`           |

## BaseLayout

**BaseLayoutProps**

| prop             | type        |
| ---------------- | ----------- |
| `header?`        | `ReactNode` |
| `sidebarLevel1?` | `ReactNode` |
| `sidebarLevel2?` | `ReactNode` |
| `pageTitle?`     | `ReactNode` |
| `children?`      | `ReactNode` |

## HeaderBar

**HeaderBarAction**

| prop    | type     |
| ------- | -------- |
| `id`    | `string` |
| `icon`  | `string` |
| `label` | `string` |

**HeaderBarUser**

| prop       | type     |
| ---------- | -------- |
| `initials` | `string` |
| `name`     | `string` |
| `company?` | `string` |

**HeaderBarProps**

| prop                 | type                   |
| -------------------- | ---------------------- |
| `logoSrc?`           | `string`               |
| `logoAlt?`           | `string`               |
| `logoWhite?`         | `boolean`              |
| `searchPlaceholder?` | `string \| false`      |
| `actions?`           | `HeaderBarAction[]`    |
| `user?`              | `HeaderBarUser`        |
| `onSearchClick?`     | `() => void`           |
| `onActionClick?`     | `(id: string) => void` |
| `children?`          | `ReactNode`            |

## PageTitle

**PageTitleProps**

| prop           | type           |
| -------------- | -------------- |
| `title`        | `string`       |
| `breadcrumb?`  | `Breadcrumb[]` |
| `description?` | `ReactNode`    |
| `actions?`     | `ReactNode`    |

## Sidebar

**SidebarProps**

| prop                | type                   |
| ------------------- | ---------------------- |
| `groups`            | `SidebarNavItem[][]`   |
| `activeId?`         | `string`               |
| `onSelect?`         | `(id: string) => void` |
| `level2?`           | `SidebarLevel2`        |
| `defaultCollapsed?` | `boolean`              |

## SidebarNavLevel1

**SidebarNavItem**

| prop           | type      |
| -------------- | --------- |
| `id`           | `string`  |
| `label`        | `string`  |
| `icon`         | `string`  |
| `hasChildren?` | `boolean` |

**SidebarNavLevel1Props**

| prop          | type                   |
| ------------- | ---------------------- |
| `groups`      | `SidebarNavItem[][]`   |
| `activeId?`   | `string`               |
| `collapsed?`  | `boolean`              |
| `showToggle?` | `boolean`              |
| `onToggle?`   | `() => void`           |
| `onSelect?`   | `(id: string) => void` |
| `footer?`     | `ReactNode`            |

## SidebarNavLevel2

**SidebarNavPanelItem**

| prop        | type                     |
| ----------- | ------------------------ |
| `id`        | `string`                 |
| `label`     | `string`                 |
| `children?` | `SidebarNavPanelChild[]` |

**SidebarNavLevel2Props**

| prop        | type                    |
| ----------- | ----------------------- |
| `title`     | `string`                |
| `items`     | `SidebarNavPanelItem[]` |
| `activeId?` | `string`                |
| `onSelect?` | `(id: string) => void`  |
