import type { ReactNode } from "react";

/**
 * The data-table empty state: illustration + title + caption + an optional
 * secondary-variant Button (rule/empty-state-structure). Ported from
 * ai-gateway-fe's common/EmptyState, itself ported from erp-app's
 * ErpTablePage #empty slot.
 *
 * `inline` is the "filtered to nothing" variant: tighter rhythm, no
 * illustration, shown in place of the rows while filters are active.
 */
export function EmptyState({
  title,
  description,
  action,
  inline = false,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  inline?: boolean;
}) {
  return (
    <div className={`empty-state${inline ? " empty-state--inline" : ""}`}>
      {!inline && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="empty-state__illustration"
          src="/illustrations/empty-folder.png"
          alt=""
          aria-hidden="true"
          width={288}
          height={240}
        />
      )}
      <p className="empty-state__title">{title}</p>
      {description && <p className="empty-state__description">{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
