export { Button } from './Button';
export type { PixelButtonProps, ButtonVariant, ButtonSize } from './Button';

export { ButtonGroup } from './ButtonGroup';
export type { ButtonGroupProps } from './ButtonGroup';

export {
  Modal,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
} from './Modal';
export type { ModalProps, ModalSize } from './Modal';

export { Drawer, DrawerHeader, DrawerCloseButton, DrawerBody, DrawerFooter } from './Drawer';
export type { DrawerProps, DrawerSize } from './Drawer';

export { Banner } from './Banner';
export type { BannerProps, BannerVariant } from './Banner';

export { Spinner } from './Spinner';
export type { SpinnerProps, SpinnerSize } from './Spinner';

export { Stepper } from './Stepper';
export type { StepperProps, StepperStep, StepState } from './Stepper';

export { Text } from './Text';
export type { TextProps, TextSize, TextWeight } from './Text';

export { TextLink } from './TextLink';
export type { TextLinkProps, TextLinkVariant } from './TextLink';

export { Divider } from './Divider';
export type { DividerProps, DividerOrientation } from './Divider';

export { Skeleton } from './Skeleton';
export { SkeletonText } from './Skeleton';
export type { SkeletonProps, SkeletonTextProps } from './Skeleton';

export { Checkbox } from './Checkbox';
export type { CheckboxProps } from './Checkbox';

export { Radio } from './Radio';
export type { RadioProps } from './Radio';

export { Toggle } from './Toggle';
export type { ToggleProps } from './Toggle';

export { Tag } from './Tag';
export type { TagProps, TagVariant, TagSize } from './Tag';

export { Badge } from './Badge';
export type { BadgeProps, BadgeVariant, BadgeColor } from './Badge';

export { Avatar } from './Avatar';
export { AvatarGroup } from './AvatarGroup';
export type { AvatarGroupProps } from './AvatarGroup';
export type { AvatarProps, AvatarVariant, AvatarColor, AvatarSize } from './Avatar';

export { Input } from './Input';
export type { InputProps, InputVariant } from './Input';

export { Textarea } from './Textarea';
export type { TextareaProps } from './Textarea';

export { AireneBrandIcon } from './icons/AireneBrandIcon';
export type { AireneBrandIconProps } from './icons/AireneBrandIcon';


export { FormControl } from './FormControl';
export type { FormControlProps } from './FormControl';

export { Progress } from './Progress';
export type { ProgressProps, ProgressVariant, ProgressSize, ProgressColor } from './Progress';

export { Tooltip } from './Tooltip';
export type { TooltipProps, TooltipPlacement } from './Tooltip';

export { SegmentedControl } from './SegmentedControl';
export type { SegmentedControlProps, SegmentedControlOption } from './SegmentedControl';

export { Tabs } from './Tabs';
export type { TabsProps, TabItem } from './Tabs';

export { Accordion } from './Accordion';
export type { AccordionProps, AccordionItem } from './Accordion';

export { ContentList } from './ContentList';
export type { ContentListProps } from './ContentList';

export { Toast } from './Toast';
export type { ToastProps, ToastVariant } from './Toast';

export { Popover, PopoverListItem } from './Popover';
export type { PopoverProps, PopoverListItemProps } from './Popover';
export { PopoverDivider, PopoverIconItem, PopoverSubmenu } from './PopoverSubmenu';
export type { PopoverIconItemProps, PopoverSubmenuProps } from './PopoverSubmenu';

export { Select } from './Select';
export type { SelectProps, SelectOption, SelectSize } from './Select';

export { Icon } from './Icon';
export type { IconProps, IconSize } from './Icon';

export { Timeline } from './Timeline';
export type { TimelineProps, TimelineItemData } from './Timeline';

export { InputTag } from './InputTag';
export type { InputTagProps } from './InputTag';

export { Upload, UploadListItem } from './Upload';
export type {
  UploadProps,
  UploadListItemProps,
  UploadListItemStatus,
  UploadFileType,
} from './Upload';

export { Broadcast } from './Broadcast';
export type { BroadcastProps, BroadcastVariant } from './Broadcast';

export { Dropzone } from './Dropzone';
export type { DropzoneProps } from './Dropzone';

export { Carousel } from './Carousel';
export type { CarouselProps } from './Carousel';

export { Tour } from './Tour';
export type { TourProps, TourStep } from './Tour';
export { Coachmark } from './Coachmark';
export type { CoachmarkAction, CoachmarkProps } from './Coachmark';

export { Chart } from './Chart';
export type { ChartProps, ChartDatum } from './Chart';
export { LineChart } from './LineChart';
export type { LineChartProps, LineChartSeries } from './LineChart';
export { HeatmapChart } from './HeatmapChart';
export type { HeatmapChartProps, HeatmapCell } from './HeatmapChart';

// `PixelSourceCode` is deliberately NOT re-exported here, and this comment is
// the reason rather than an oversight.
//
// It reads `data/pixelComponentSource.ts`, which is an EAGER
// `import.meta.glob('../components/pixel/*.tsx', { query: '?raw' })` — the
// literal source text of all 43 Pixel components, 113 538 bytes of it, built
// into a lookup table by a top-level loop. A module whose top level does work
// cannot be tree-shaken away, so every file that wrote `import { Button } from
// '../pixel'` — and 40-odd of them do, across settings, artifacts and chat —
// dragged all 113 kB into the entry chunk. That is 18.7 % of the bundle that
// blocks first paint (measured 2026-09-20; see
// docs/rfcs/load-performance-from-trace.md), shipped to every signed-in user
// to serve a "View source" accordion on an internal design-system route.
//
// Nothing imports `PixelSourceCode` today. If a `/pixel` preview page wants it
// back, import it from './PixelSourceCode' directly — the deep path keeps the
// cost on that route's chunk, where it belongs. Putting it back in this barrel
// puts it back in everyone's first paint.
//
// `src/__tests__/pixelBarrelWeight.test.ts` fails if this line returns.




export { Autocomplete } from './Autocomplete';
export { AutocompleteMultiple } from './AutocompleteMultiple';
export type { AutocompleteMultipleProps } from './AutocompleteMultiple';
export { DatePicker } from './DatePicker';
export type { DatePickerProps } from './DatePicker';
export { DateRangePicker } from './DateRangePicker';
export type { DateRangePickerProps, DateRange, DateRangePreset } from './DateRangePicker';
export { TimePicker } from './TimePicker';
export type { TimePickerProps } from './TimePicker';
export type { AutocompleteProps, AutocompleteOption } from './Autocomplete';

// ── Patterns & Layout (composed, product-level) ──
export { HoverCard } from './patterns/HoverCard';
export { HeaderBar } from './patterns/HeaderBar';
export type { HeaderBarProps, HeaderBarAction, HeaderBarUser } from './patterns/HeaderBar';
export { HeaderUserMenu } from './patterns/HeaderUserMenu';
export type { HeaderUserMenuProps, HeaderUserMenuCompany } from './patterns/HeaderUserMenu';
export { ERP_HEADER_ACTIONS } from './patterns/headerBarActions';
export { PageTitle } from './patterns/PageTitle';
export type { PageTitleProps, Breadcrumb } from './patterns/PageTitle';
export { HeaderList } from './patterns/HeaderList';
export type { HeaderListProps } from './patterns/HeaderList';
export { SidebarNavLevel1 } from './patterns/SidebarNavLevel1';
export type { SidebarNavLevel1Props, SidebarNavItem } from './patterns/SidebarNavLevel1';
export { SidebarNavLevel2 } from './patterns/SidebarNavLevel2';
export type {
  SidebarNavLevel2Props,
  SidebarNavPanelItem,
  SidebarNavPanelChild,
} from './patterns/SidebarNavLevel2';
export { Sidebar } from './patterns/Sidebar';
export type { SidebarProps, SidebarLevel2 } from './patterns/Sidebar';
export { BaseLayout } from './patterns/BaseLayout';
export type { BaseLayoutProps } from './patterns/BaseLayout';
export { ErpDropzone } from './patterns/ErpDropzone';
export type { ErpDropzoneProps } from './patterns/ErpDropzone';
export { ImportModal } from './patterns/ImportModal';
export type { ImportModalProps } from './patterns/ImportModal';
export { AssignDrawer } from './patterns/AssignDrawer';
export type { AssignDrawerProps, AssignItem } from './patterns/AssignDrawer';
export { DeleteConfirmModal } from './patterns/DeleteConfirmModal';
export type { DeleteConfirmModalProps } from './patterns/DeleteConfirmModal';
export { Pagination } from './patterns/Pagination';
export type { PaginationProps } from './patterns/Pagination';

export {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  TableSortMenu,
  TableSortHeader,
  TableBulkBar,
  TableSkeleton,
  TableSelectLead,
} from './Table';
export type {
  TableProps,
  TableRowProps,
  TableHeaderCellProps,
  TableCellProps,
  TableAlign,
  TableSortMenuProps,
  TableSortHeaderProps,
  TableBulkBarProps,
  TableSkeletonProps,
  TableSkeletonColumn,
  TableSortDir,
  TableSortType,
} from './Table';

// ── Machitori app-level patterns and helpers (single source with the library) ──
export { buttonClassName } from './Button';
export { Page, PageSkeleton, PageTabs } from './patterns/Page';
export { StickyActionBar } from './patterns/StickyActionBar';
export { DetailJumpTo } from './patterns/DetailJumpTo';
export { ProductRail } from './patterns/ProductRail';
export type { ProductRailItem } from './patterns/ProductRail';
export type { JumpItem } from './patterns/DetailJumpTo';
export type { PageProps, PageCrumb } from './patterns/Page';
export { EmptyState } from './patterns/EmptyState';
export { ToastHost } from './patterns/ToastHost';
export { toast } from './toast-store';
export { badgeColor } from './status';
export { ComboboxTrigger } from './ComboboxTrigger';
export type { ComboboxTriggerProps } from './ComboboxTrigger';
export { UrlPagination, usePagedRows, useLocalPagedRows } from './patterns/UrlPagination';
export { useProgressiveRows } from './patterns/ProgressiveRows';
export { useTableSort, UrlSortHead, type SortColumn } from './patterns/TableSort';
export { compareSortValues, sortRows, parseSort, type SortValue } from './sort';
export { PAGE_SIZE_OPTIONS, DEFAULT_PAGE_SIZE, parsePageSize } from './pagination';
export { FormLayout, FormSection, FormRow, FormActions } from './patterns/FormLayout';
export type { FormLayoutProps } from './patterns/FormLayout';
export { FilterBar, UrlSearchInput, UrlFilterSelect } from './patterns/FilterBar';
export { RowActions, ActionsMenu, PageMoreActions } from './patterns/Menus';
export type { MenuAction, MenuGroups } from './patterns/Menus';
export { DetailBody, DetailSection, InfoList } from './patterns/DetailSection';
export type { InfoRow } from './patterns/DetailSection';
export { ColumnsMenu } from "./patterns/ColumnsMenu";
