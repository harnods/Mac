"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  Divider,
  EmptyState,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  badgeColor,
  toast,
  useTableSort,
} from "@/pixel";
import { createClient } from "@/lib/supabase/client";
import { formatRp } from "@/lib/format";
import { formatRate, PBJT_RATE, SERVICE_CHARGE_RATE } from "@/lib/order-charges";
import { closeTableBill } from "@/app/actions/orders";

type OpenOrder = {
  table_id: string;
  table_name_snapshot: string;
  total: number;
  status: string;
};

type TableBill = {
  tableId: string;
  tableName: string;
  orderCount: number;
  total: number;
  statuses: string[];
};

type OrderDetail = {
  id: string;
  order_number: string;
  subtotal: number;
  service_charge: number;
  tax_total: number;
  total: number;
  order_items: { name_snapshot: string; qty: number; unit_price: number; line_total: number }[];
};

const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });
const spread: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-3)",
};

function groupByTable(orders: OpenOrder[]): TableBill[] {
  const map = new Map<string, TableBill>();
  for (const o of orders) {
    const existing = map.get(o.table_id);
    if (existing) {
      existing.orderCount++;
      existing.total += o.total;
      if (!existing.statuses.includes(o.status)) existing.statuses.push(o.status);
    } else {
      map.set(o.table_id, {
        tableId: o.table_id,
        tableName: o.table_name_snapshot,
        orderCount: 1,
        total: o.total,
        statuses: [o.status],
      });
    }
  }
  return [...map.values()].sort((a, b) => a.tableName.localeCompare(b.tableName));
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function AmountRow({ label, value, strong = false }: { label: ReactNode; value: number; strong?: boolean }) {
  return (
    <div style={spread}>
      <Text as="span" size={strong ? "h3" : "body"} weight={strong ? "semiBold" : "regular"} style={strong ? undefined : secondary}>
        {label}
      </Text>
      <Text as="span" size={strong ? "h3" : "body"} weight={strong ? "semiBold" : "regular"}>
        {formatRp(value)}
      </Text>
    </div>
  );
}

export function BillsClient({ initialOrders }: { initialOrders: OpenOrder[] }) {
  const router = useRouter();
  const bills = useMemo(() => groupByTable(initialOrders), [initialOrders]);
  const [closing, startClose] = useTransition();
  const [selectedBill, setSelectedBill] = useState<TableBill | null>(null);
  const [orderDetails, setOrderDetails] = useState<OrderDetail[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const supabase = useRef(createClient());
  const { rows: sortedBills, sortHead } = useTableSort(bills, {
    table: { type: "text", value: (b) => b.tableName },
    orders: { type: "number", value: (b) => b.orderCount },
    status: { type: "text", value: (b) => b.statuses.join(", ") },
    total: { type: "number", value: (b) => b.total },
  });

  useEffect(() => {
    const client = supabase.current;
    const channel = client
      .channel("bills-board")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        router.refresh();
      })
      .subscribe();
    return () => { client.removeChannel(channel); };
  }, [router]);

  async function openBillDialog(bill: TableBill) {
    setSelectedBill(bill);
    setServerError(null);
    setLoadingDetails(true);
    const { data } = await supabase.current
      .from("orders")
      .select("id, order_number, subtotal, service_charge, tax_total, total, order_items(name_snapshot, qty, unit_price, line_total)")
      .eq("table_id", bill.tableId)
      .in("status", ["new", "preparing", "ready"])
      .order("created_at", { ascending: true });
    setOrderDetails((data ?? []) as unknown as OrderDetail[]);
    setLoadingDetails(false);
  }

  function confirmClose() {
    if (!selectedBill || loadingDetails) return;
    const { tableId, tableName } = selectedBill;
    startClose(async () => {
      const res = await closeTableBill(tableId);
      if (!res.ok) {
        setServerError(res.error);
      } else {
        toast.success(`Bill ${tableName} closed`);
        setSelectedBill(null);
        router.refresh();
      }
    });
  }

  if (bills.length === 0) {
    return <EmptyState title="No open bills" description="Open bills will appear here." />;
  }

  const subtotal = orderDetails.reduce((s, o) => s + Number(o.subtotal), 0);
  const serviceCharge = orderDetails.reduce((s, o) => s + Number(o.service_charge), 0);
  const taxTotal = orderDetails.reduce((s, o) => s + Number(o.tax_total), 0);
  const grandTotal = orderDetails.reduce((s, o) => s + Number(o.total), 0);

  return (
    <>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell>{sortHead("table", "Table")}</TableHeaderCell>
            <TableHeaderCell align="right">{sortHead("orders", "Orders")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
            <TableHeaderCell align="right">{sortHead("total", "Total")}</TableHeaderCell>
            <TableHeaderCell aria-label="Actions" />
          </TableRow>
        </TableHead>
        <TableBody>
          {sortedBills.map((bill) => (
            <TableRow key={bill.tableId}>
              <TableCell>{bill.tableName}</TableCell>
              <TableCell align="right">{bill.orderCount}</TableCell>
              <TableCell>
                <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "var(--mp-spacing-1)" }}>
                  {bill.statuses.map((s) => (
                    <Badge key={s} color={badgeColor(s)}>
                      {capitalize(s)}
                    </Badge>
                  ))}
                </span>
              </TableCell>
              <TableCell align="right" className="pxl-datatable__td--nowrap">
                {formatRp(bill.total)}
              </TableCell>
              <TableCell align="right">
                <Button variant="secondary" onClick={() => openBillDialog(bill)}>
                  Close bill
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Modal isOpen={!!selectedBill} onClose={() => setSelectedBill(null)} size="md">
        <ModalContent>
          <ModalHeader>
            {selectedBill?.tableName} — Summary
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            {loadingDetails ? (
              <div style={stack("var(--mp-spacing-3)")} aria-busy="true">
                <Skeleton width="60%" height={20} />
                <Skeleton width="80%" height={20} />
                <Skeleton width="40%" height={20} />
              </div>
            ) : (
              <div style={stack("var(--mp-spacing-5)")}>
                {serverError && <Banner variant="danger">{serverError}</Banner>}
                {orderDetails.map((order, i) => (
                  <div key={order.id} style={stack("var(--mp-spacing-2)")}>
                    <Text as="span" size="body-small" weight="semiBold" style={secondary}>
                      Order #{i + 1} · {order.order_number}
                    </Text>
                    {order.order_items.map((item, j) => (
                      <div key={j} style={spread}>
                        <Text as="span" size="body">
                          <span style={secondary}>{item.qty}×</span> {item.name_snapshot}
                        </Text>
                        <Text as="span" size="body" style={{ whiteSpace: "nowrap" }}>
                          {formatRp(item.line_total)}
                        </Text>
                      </div>
                    ))}
                  </div>
                ))}

                <Divider />

                <div style={stack("var(--mp-spacing-2)")}>
                  <AmountRow label="Subtotal" value={subtotal} />
                  <AmountRow label={`Service charge (${formatRate(SERVICE_CHARGE_RATE)})`} value={serviceCharge} />
                  <AmountRow label={`PBJT (${formatRate(PBJT_RATE)})`} value={taxTotal} />
                </div>
                <AmountRow label="Total" value={grandTotal} strong />
              </div>
            )}
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setSelectedBill(null)}>
                Cancel
              </Button>
              <Button onClick={confirmClose} isLoading={closing}>
                Close bill
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
