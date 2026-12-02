"use client";

import { useEffect, useState, useTransition, type CSSProperties } from "react";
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
  PageTabs,
  Tabs,
  Text,
  badgeColor,
  toast,
} from "@/pixel";
import { formatDateTime } from "@/lib/format";
import { setOnlineOrderStatus, type AdminOnlineOrder } from "@/app/actions/online-order";

const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  preparing: "Preparing",
  ready: "Ready",
  picked_up: "Picked up",
  cancelled: "Cancelled",
};

const NEXT: Record<string, { to: AdminOnlineOrder["status"]; label: string } | null> = {
  paid: { to: "preparing", label: "Start preparing" },
  preparing: { to: "ready", label: "Mark ready" },
  ready: { to: "picked_up", label: "Mark picked up" },
};

const TABS = [
  { key: "active", label: "Active" },
  { key: "picked_up", label: "Completed" },
  { key: "all", label: "All" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });
const spread: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-3)",
};

/**
 * Grab & Go orders: Active / Completed / All tabs, then a board of order cards
 * (pickup code, status, items, note) with the next-step action. Refreshes every
 * 12 s so newly paid orders show up for the kitchen.
 */
export function OnlineOrdersBoard({
  orders,
  canEdit,
}: {
  orders: AdminOnlineOrder[];
  /** Move orders along / cancel them (sales:edit). */
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<TabKey>("active");
  const [cancelTarget, setCancelTarget] = useState<AdminOnlineOrder | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Auto-refresh so newly paid orders show up for the kitchen.
  useEffect(() => {
    const iv = setInterval(() => router.refresh(), 12000);
    return () => clearInterval(iv);
  }, [router]);

  const shown = orders.filter((o) => {
    if (tab === "all") return true;
    if (tab === "picked_up") return o.status === "picked_up" || o.status === "cancelled";
    return ["paid", "preparing", "ready"].includes(o.status); // active
  });

  function advance(o: AdminOnlineOrder, to: AdminOnlineOrder["status"], label: string) {
    start(async () => {
      const res = await setOnlineOrderStatus(o.id, to);
      if (!res.ok) {
        // A failed status move has no field to sit under (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(label);
      router.refresh();
    });
  }

  function confirmCancel() {
    if (!cancelTarget) return;
    const id = cancelTarget.id;
    start(async () => {
      const res = await setOnlineOrderStatus(id, "cancelled");
      if (!res.ok) {
        setCancelError(res.error);
        return;
      }
      toast.success("Order cancelled");
      setCancelTarget(null);
      router.refresh();
    });
  }

  const activeCount = orders.filter((o) => ["paid", "preparing", "ready"].includes(o.status)).length;

  return (
    <div style={stack("var(--mp-spacing-5)")}>
      <PageTabs>
        <Tabs
          hasBorder={false}
          value={tab}
          onChange={(v) => setTab(v as TabKey)}
          items={TABS.map((t) => ({
            value: t.key,
            label: `${t.label}${t.key === "active" && activeCount > 0 ? ` (${activeCount})` : ""}`,
          }))}
        />
      </PageTabs>

      {shown.length === 0 ? (
        <EmptyState inline title="No orders here" />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, var(--mp-sizes-65)), 1fr))",
            gap: "var(--mp-spacing-3)",
            alignItems: "start",
          }}
        >
          {shown.map((o) => {
            const next = canEdit ? NEXT[o.status] : undefined;
            const canCancel = canEdit && (o.status === "paid" || o.status === "preparing");
            return (
              <div
                key={o.id}
                style={{
                  ...stack("var(--mp-spacing-2)"),
                  padding: "var(--mp-spacing-4)",
                  border: "var(--mp-border-widths-sm) solid var(--pxl-border-default)",
                  borderRadius: "var(--pxl-radius-md)",
                  background: "var(--mp-colors-background-surface)",
                }}
              >
                <div style={{ ...spread, alignItems: "flex-start" }}>
                  <div style={stack("var(--mp-spacing-1)")}>
                    <span style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                      <Text as="span" size="h3" weight="semiBold">
                        {o.pickup_code}
                      </Text>
                      <Badge color={badgeColor(o.status)}>{STATUS_LABEL[o.status] ?? o.status}</Badge>
                    </span>
                    <Text as="span" size="body-small" style={secondary}>
                      {o.order_number} · {formatDateTime(o.created_at)}
                    </Text>
                  </div>
                  <Text as="span" size="body" weight="semiBold" style={{ whiteSpace: "nowrap" }}>
                    {rp(o.total)}
                  </Text>
                </div>

                <Text as="span" size="body">
                  {o.customer_name}
                  <span style={secondary}> · {o.customer_phone}</span>
                </Text>

                <ul style={{ ...stack("var(--mp-spacing-1)"), listStyle: "none", margin: 0, padding: 0 }}>
                  {o.items.map((it) => (
                    <li key={it.id}>
                      <Text as="span" size="body">
                        {it.qty}× <span style={secondary}>{it.name_snapshot}</span>
                      </Text>
                    </li>
                  ))}
                </ul>
                {o.note && (
                  <Text
                    size="body-small"
                    style={{
                      ...secondary,
                      padding: "var(--mp-spacing-1) var(--mp-spacing-2)",
                      borderRadius: "var(--pxl-radius-sm)",
                      background: "var(--mp-colors-background-neutral-subtle)",
                    }}
                  >
                    Note: {o.note}
                  </Text>
                )}

                {(next || canCancel) && (
                  <>
                    <Divider />
                    <ButtonGroup>
                      {canCancel && (
                        <Button
                          variant="dangerSubtle"
                          onClick={() => {
                            setCancelError(null);
                            setCancelTarget(o);
                          }}
                        >
                          Cancel order
                        </Button>
                      )}
                      {next && (
                        <Button variant="secondary" isLoading={pending} onClick={() => advance(o, next.to, next.label)}>
                          {next.label}
                        </Button>
                      )}
                    </ButtonGroup>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Cancelling is destructive — confirm first (rule/btn-danger-confirm). */}
      <Modal isOpen={!!cancelTarget} onClose={() => setCancelTarget(null)} size="sm">
        <ModalContent>
          <ModalHeader>
            Cancel order {cancelTarget?.pickup_code}?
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
    </div>
  );
}
