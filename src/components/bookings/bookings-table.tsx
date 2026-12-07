"use client";

import { useRouter } from "next/navigation";
import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { formatNo, formatRp, formatWeekdayFullDate } from "@/lib/format";
import { BOOKING_STATUS, DP_STATE, kindLabel, shortTime, type BookingKind, type BookingStatus, type DpState } from "@/lib/bookings";

export type BookingRow = {
  id: string;
  number: number;
  kind: BookingKind;
  title: string;
  customer_name: string;
  customer_phone: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: number;
  status: BookingStatus;
  items: number;
  estimate: number;
  dp: DpState;
};

/** The bookings list: sorted and paged in the browser (one tenant's bookings fit). */
export function BookingsTable({ rows }: { rows: BookingRow[] }) {
  const router = useRouter();
  const { rows: sorted, sortHead } = useTableSort(rows, {
    number: { type: "number", value: (r) => r.number },
    title: { type: "text", value: (r) => r.title },
    date: { type: "text", value: (r) => `${r.booking_date} ${r.start_time}` },
    customer: { type: "text", value: (r) => r.customer_name },
    kind: { type: "text", value: (r) => kindLabel(r.kind) },
    pax: { type: "number", value: (r) => r.pax },
    estimate: { type: "number", value: (r) => (r.items ? r.estimate : null) },
    status: { type: "text", value: (r) => BOOKING_STATUS[r.status].label },
    dp: { type: "text", value: (r) => (r.dp === "none" ? null : DP_STATE[r.dp].label) },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);
  return (
    <div>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell>{sortHead("number", "Number")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("title", "Title")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("customer", "Customer")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("kind", "Type")}</TableHeaderCell>
            <TableHeaderCell align="right">{sortHead("pax", "Guests")}</TableHeaderCell>
            <TableHeaderCell align="right">{sortHead("estimate", "Pre-order")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("dp", "Down payment")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {pageRows.map((r) => (
            <TableRow key={r.id} interactive onClick={() => router.push(`/bookings/${r.id}`)}>
              <TableCell className="pxl-datatable__td--nowrap">
                <Button variant="textLink" href={`/bookings/${r.id}`} onClick={(e: React.MouseEvent) => e.stopPropagation()}>
                  {formatNo(r.number)}
                </Button>
              </TableCell>
              <TableCell>{r.title}</TableCell>
              <TableCell className="pxl-datatable__td--nowrap">
                {formatWeekdayFullDate(r.booking_date)}
                <span className="pxl-datatable__sub" style={{ display: "block" }}>
                  {shortTime(r.start_time)}–{shortTime(r.end_time)}
                </span>
              </TableCell>
              <TableCell>
                {r.customer_name}
                {r.customer_phone && (
                  <span className="pxl-datatable__sub" style={{ display: "block" }}>
                    {r.customer_phone}
                  </span>
                )}
              </TableCell>
              <TableCell className="pxl-datatable__td--nowrap">{kindLabel(r.kind)}</TableCell>
              <TableCell align="right">{r.pax}</TableCell>
              <TableCell align="right" className="pxl-datatable__td--nowrap">
                {r.items ? (
                  <>
                    {formatRp(r.estimate)}
                    <span className="pxl-datatable__sub" style={{ display: "block" }}>
                      {r.items} item{r.items === 1 ? "" : "s"}
                    </span>
                  </>
                ) : (
                  <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>—</Text>
                )}
              </TableCell>
              <TableCell>
                {r.dp === "none" ? <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>—</Text> : <Badge color={DP_STATE[r.dp].color}>{DP_STATE[r.dp].label}</Badge>}
              </TableCell>
              <TableCell>
                <Badge color={BOOKING_STATUS[r.status].color}>{BOOKING_STATUS[r.status].label}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pagination}
    </div>
  );
}
