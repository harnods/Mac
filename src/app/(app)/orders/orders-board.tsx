"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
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
  Tag,
  Text,
  toast,
} from "@/pixel";
import { createClient } from "@/lib/supabase/client";
import { formatRp } from "@/lib/format";
import { updateOrderStatus } from "@/app/actions/orders";

export type Order = {
  id: string;
  order_number: string;
  status: "new" | "preparing" | "ready";
  customer_name: string | null;
  customer_phone: string | null;
  table_name_snapshot: string | null;
  total: number;
  notes: string | null;
  printed_at: string | null;
  created_at: string;
  order_items: OrderItem[];
};

type OrderItem = {
  id: string;
  name_snapshot: string;
  qty: number;
  line_total: number;
  note: string | null;
  item: {
    id: string;
    name: string;
    categories: { name: string } | null;
  } | null;
};

export type BoardView = "all" | "bar" | "kitchen";

const COLUMNS: { key: Order["status"]; label: string; next: string; nextLabel: string }[] = [
  { key: "new", label: "New", next: "preparing", nextLabel: "Prepare" },
  { key: "preparing", label: "Preparing", next: "ready", nextLabel: "Ready" },
  { key: "ready", label: "Ready for pickup", next: "completed", nextLabel: "Complete" },
];

function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  return `${h} hr ago`;
}

const BAR_CATEGORY_KEYWORDS = ["espresso", "coffee", "matcha", "non coffee", "drink", "beverage", "tea"];
const BAR_ITEM_KEYWORDS = [
  "affogato",
  "americano",
  "brew",
  "cappuccino",
  "chamomile",
  "coffee",
  "espresso",
  "fizz",
  "float",
  "latte",
  "matcha",
  "mocha",
  "ocha",
  "soda",
  "tea",
  "ube coffee",
  "yuzu",
];

function isBarItem(item: OrderItem) {
  const category = item.item?.categories?.name?.toLowerCase() ?? "";
  const name = (item.item?.name ?? item.name_snapshot).toLowerCase();
  return (
    BAR_CATEGORY_KEYWORDS.some((keyword) => category.includes(keyword)) ||
    BAR_ITEM_KEYWORDS.some((keyword) => name.includes(keyword))
  );
}

function getOrderItemsForView(order: Order, view: BoardView) {
  if (view === "all") return order.order_items;
  return order.order_items.filter((item) =>
    view === "bar" ? isBarItem(item) : !isBarItem(item),
  );
}

function getOrderTotalForView(order: Order, view: BoardView) {
  if (view === "all") return Number(order.total);
  return getOrderItemsForView(order, view).reduce((sum, item) => sum + Number(item.line_total), 0);
}


const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });
const spread: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-3)",
};
const card: CSSProperties = {
  ...stack("var(--mp-spacing-2)"),
  padding: "var(--mp-spacing-3) var(--mp-spacing-4)",
  border: "var(--mp-border-widths-sm) solid var(--pxl-border-default)",
  borderRadius: "var(--pxl-radius-md)",
  background: "var(--mp-colors-background-surface)",
};

/**
 * The bar / kitchen pipeline: three status columns of order cards, live via a
 * Supabase realtime channel (new orders chime and toast). Cards are built from
 * Pixel Text / Tag / Button with token-only layout — a board, not a table.
 */
export function OrdersBoard({ initialOrders, view = "all" }: { initialOrders: Order[]; view?: BoardView }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const knownIds = useRef<Set<string>>(new Set(initialOrders.map((o) => o.id)));
  const visibleOrders = useMemo(
    () =>
      initialOrders
        .map((order) => ({
          ...order,
          order_items: getOrderItemsForView(order, view),
          total: getOrderTotalForView(order, view),
        }))
        .filter((order) => order.order_items.length > 0),
    [initialOrders, view],
  );

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("orders-board")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          const row = payload.new as { id?: string } | null;
          if (payload.eventType === "INSERT" && row?.id && !knownIds.current.has(row.id)) {
            knownIds.current.add(row.id);
            toast.success("New order received");
            try {
              const ctx = new AudioContext();
              const osc = ctx.createOscillator();
              osc.frequency.value = 880;
              osc.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.15);
            } catch {
              // audio not available — ignore
            }
          }
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router]);

  function advance(orderId: string, status: string) {
    startTransition(async () => {
      const res = await updateOrderStatus(orderId, status);
      if (!res.ok) {
        // A failed status move has no field to sit under (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
      } else router.refresh();
    });
  }

  function confirmCancel() {
    if (!cancelTarget) return;
    const id = cancelTarget.id;
    startTransition(async () => {
      const res = await updateOrderStatus(id, "cancelled");
      if (!res.ok) {
        setCancelError(res.error);
        return;
      }
      toast.success("Order cancelled");
      setCancelTarget(null);
      router.refresh();
    });
  }

  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, var(--mp-sizes-65)), 1fr))",
          gap: "var(--mp-spacing-4)",
          alignItems: "start",
        }}
      >
        {COLUMNS.map((col) => {
          const orders = visibleOrders.filter((o) => o.status === col.key);
          return (
            <section key={col.key} style={stack("var(--mp-spacing-3)")}>
              <div style={spread}>
                <Text as="h2" size="h3" weight="semiBold">
                  {col.label}
                </Text>
                <Tag size="sm">{orders.length}</Tag>
              </div>
              {orders.length === 0 ? (
                <EmptyState inline title="No orders" />
              ) : (
                <div style={stack("var(--mp-spacing-3)")}>
                  {orders.map((order) => (
                    <div key={order.id} style={card}>
                      <div style={{ ...spread, alignItems: "flex-start" }}>
                        <div style={{ ...stack("var(--mp-spacing-1)"), minWidth: 0 }}>
                          <Text as="span" size="h3" weight="semiBold">
                            {order.table_name_snapshot ?? order.customer_name ?? order.customer_phone ?? "—"}
                          </Text>
                          <Text as="span" size="body-small" style={secondary}>
                            {order.order_number}
                          </Text>
                        </div>
                        <Text as="span" size="body-small" style={{ ...secondary, whiteSpace: "nowrap" }}>
                          {timeAgo(order.created_at)}
                        </Text>
                      </div>

                      <ul style={{ ...stack("var(--mp-spacing-1)"), listStyle: "none", margin: 0, padding: 0 }}>
                        {order.order_items.map((li) => (
                          <li key={li.id} style={{ minWidth: 0 }}>
                            <Text as="span" size="body" style={{ display: "block" }}>
                              <span style={secondary}>{li.qty}×</span> {li.name_snapshot}
                            </Text>
                            {li.note && (
                              <Text
                                as="span"
                                size="body-small"
                                style={{ display: "block", paddingLeft: "var(--mp-spacing-5)", color: "var(--mp-colors-text-warning)" }}
                              >
                                ↳ {li.note}
                              </Text>
                            )}
                          </li>
                        ))}
                      </ul>

                      {order.notes && (
                        <Text
                          size="body-small"
                          style={{
                            ...secondary,
                            padding: "var(--mp-spacing-1) var(--mp-spacing-2)",
                            borderRadius: "var(--pxl-radius-sm)",
                            background: "var(--mp-colors-background-neutral-subtle)",
                          }}
                        >
                          {order.notes}
                        </Text>
                      )}

                      <Divider />

                      <div style={spread}>
                        <Text as="span" size="body" weight="semiBold">
                          {formatRp(order.total)}
                        </Text>
                        <ButtonGroup>
                          <Button
                            variant="dangerSubtle"
                            onClick={() => {
                              setCancelError(null);
                              setCancelTarget(order);
                            }}
                          >
                            Cancel order
                          </Button>
                          <Button variant="secondary" onClick={() => advance(order.id, col.next)}>
                            {col.nextLabel}
                          </Button>
                        </ButtonGroup>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Cancelling an order is destructive — confirm first (rule/btn-danger-confirm). */}
      <Modal isOpen={!!cancelTarget} onClose={() => setCancelTarget(null)} size="sm">
        <ModalContent>
          <ModalHeader>
            Cancel order {cancelTarget?.order_number}?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={stack("var(--mp-spacing-4)")}>
              {cancelError && <Banner variant="danger">{cancelError}</Banner>}
              <Text size="body">Cancelled orders cannot be restored.</Text>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setCancelTarget(null)}>
                Keep order
              </Button>
              <Button variant="danger" onClick={confirmCancel} isLoading={pending}>
                Cancel order
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
