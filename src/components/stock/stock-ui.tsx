import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { Badge, ContentList, Text, badgeColor, type BadgeVariant } from "@/pixel";

/*
 * Small Pixel building blocks shared by the stock and prep-order pages: the
 * status badge, the muted second line of a table cell, signed variance text,
 * and the transaction summary grid (details-page-format.md § A.4).
 */

export type CountStatus = "draft" | "counting" | "completed";

const COUNT_STATUS_LABEL: Record<CountStatus, string> = {
  draft: "Draft",
  counting: "Counting",
  completed: "Completed",
};

/** A stock count's status (stock counts and daily counts share the set). */
/** `variant="additionalInformation"` beside a page title; the table look otherwise. */
export function CountStatusBadge({ status, variant }: { status: CountStatus; variant?: BadgeVariant }) {
  return <Badge variant={variant} color={badgeColor(status)}>{COUNT_STATUS_LABEL[status] ?? status}</Badge>;
}

const PREP_STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** A prep order's status. */
export function PrepStatusBadge({ status, variant }: { status: string; variant?: BadgeVariant }) {
  const known = status in PREP_STATUS_LABEL ? status : "pending";
  return <Badge variant={variant} color={badgeColor(known)}>{PREP_STATUS_LABEL[known]}</Badge>;
}

/** Item type labels used across the count pages. */
export const ITEM_TYPE_LABEL: Record<string, string> = {
  ingredient: "Ingredient",
  supply: "Asset",
  product: "Product",
  prep_item: "Prep item",
};

/** Secondary (muted) inline text. */
export function Muted({ children }: { children: ReactNode }) {
  return <span style={{ color: "var(--mp-colors-text-secondary)" }}>{children}</span>;
}

/** The second line of a two-line table cell (rule/table-row-two-line-10). */
export function SubLine({ children }: { children: ReactNode }) {
  return (
    <Text
      as="span"
      size="body-small"
      className="pxl-datatable__sub"
      style={{ display: "block", color: "var(--mp-colors-text-secondary)" }}
    >
      {children}
    </Text>
  );
}

/** A signed value: success colour above zero, danger below, muted at zero. */
export function SignedText({ value, children }: { value: number; children: ReactNode }) {
  const color =
    value > 0
      ? "var(--mp-colors-text-success)"
      : value < 0
        ? "var(--mp-colors-text-danger)"
        : "var(--mp-colors-text-secondary)";
  return (
    <span style={{ color }}>
      {value > 0 ? "+" : ""}
      {children}
    </span>
  );
}

/** An inline error caption under a control that is not a FormControl field (rule/field-invalid-caption). */
export function ErrorCaption({ children }: { children: ReactNode }) {
  return (
    <Text as="p" size="body-small" role="alert" style={{ color: "var(--mp-colors-text-danger)" }}>
      {children}
    </Text>
  );
}

/** The fields of a summary, with grouping fragments (<>…</>) opened up. */
function flattenFields(children: ReactNode): ReactElement[] {
  return Children.toArray(children).flatMap((c) =>
    isValidElement<{ children?: ReactNode }>(c) && c.type === Fragment
      ? flattenFields(c.props.children)
      : isValidElement(c)
        ? [c as ReactElement]
        : [],
  );
}

/**
 * A detail page's header list: one column, the fields stacked top to bottom
 * in the order given (owner, 2026-12-03), each label | value on one line like
 * InfoList. As wide as a form (6 of the 12 columns).
 */
export function SummaryGrid({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", maxWidth: "var(--form-max-width)" }}>
      {flattenFields(children)}
    </div>
  );
}

/**
 * One field of a detail page's header list: label on the left, value on the
 * right (ContentList horizontal, like InfoList). An empty value reads "—".
 * `plain` is kept for long text (notes, reasons); it no longer changes the layout.
 */
export function SummaryField({ label, children }: { label: ReactNode; children?: ReactNode; plain?: boolean }) {
  const empty = children === null || children === undefined || children === "";
  return (
    <ContentList label={label} horizontal>
      {empty ? "—" : children}
    </ContentList>
  );
}

/** A timestamp over the person who did it (summary fields). */
export function WhenWho({ when, who }: { when: string; who: string }) {
  return (
    <>
      <span style={{ display: "block" }}>{when}</span>
      <Text
        as="span"
        size="body-small"
        style={{
          display: "block",
          color: "var(--mp-colors-text-secondary)",
          // Under a large semibold value: back to the regular weight.
          fontWeight: "var(--mp-font-weights-regular)",
        }}
      >
        {who}
      </Text>
    </>
  );
}
