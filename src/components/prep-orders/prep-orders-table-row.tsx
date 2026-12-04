"use client";

import { useRouter } from "next/navigation";
import { RowActions, TableCell, TableRow, TextLink } from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { Muted, PrepStatusBadge } from "@/components/stock/stock-ui";
import { formatNo, formatDate, updaterName } from "@/lib/format";
import type { PrepOrderListItem } from "@/components/prep-orders/prep-orders-table";

export function PrepOrderTableRow({
  order,
  showProduct = true,
  showStatus = true,
  showQty = true,
  showDate = true,
  showCreatedBy = true,
}: {
  order: PrepOrderListItem;
  showProduct?: boolean;
  showStatus?: boolean;
  showQty?: boolean;
  showDate?: boolean;
  showCreatedBy?: boolean;
}) {
  const router = useRouter();
  const href = `/prep-orders/${order.id}`;

  return (
    // The whole row opens the prep order (rule/table-rows-static allows `interactive`).
    <TableRow interactive onClick={() => router.push(href)}>
      <TableCell>
        <TextLink
          href={href}
          onClick={(e) => {
            e.stopPropagation();
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            router.push(href);
          }}
        >
          {formatNo(order.number)}
        </TextLink>
      </TableCell>
      {showProduct && <TableCell>{order.product?.name ?? "—"}</TableCell>}
      {showStatus && (
        <TableCell>
          <PrepStatusBadge status={order.status} />
        </TableCell>
      )}
      {showQty && (
        <TableCell align="right" className="pxl-datatable__td--nowrap">
          {order.qty_to_prep != null ? (
            <Qty value={order.qty_to_prep} unit={order.unit ?? "pcs"} bare />
          ) : (
            <Muted>
              — <Qty value={order.target_qty} unit={order.unit ?? "pcs"} bare /> target
            </Muted>
          )}
        </TableCell>
      )}
      {showQty && <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{order.unit ?? "pcs"}</TableCell>}
      {showDate && <TableCell className="pxl-datatable__td--nowrap">{formatDate(order.planned_date)}</TableCell>}
      {showCreatedBy && <TableCell>{updaterName(order.creator)}</TableCell>}
      <TableCell align="right">
        <RowActions label={`Actions for prep order ${formatNo(order.number)}`} groups={[[{ label: "View details", href }]]} />
      </TableCell>
    </TableRow>
  );
}
