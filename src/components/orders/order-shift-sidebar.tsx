"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import { closeOrderShift, openOrderShift } from "@/app/actions/orders";
import { Badge, Banner, Button, Text } from "@/components/pixel";
import { badgeColor } from "@/lib/status-badge";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/format";
import type { OrderShiftSummary } from "./order-shift-indicator";

function personName(person: { full_name: string | null; email: string } | null) {
  if (!person) return "Unknown";
  return person.full_name || person.email.split("@")[0];
}

/** `showTitle={false}` where the surrounding nav section already says "Shift". */
export function OrderShiftSidebar({ showTitle = true }: { showTitle?: boolean } = {}) {
  const router = useRouter();
  const supabase = useRef(createClient());
  const [pending, startTransition] = useTransition();
  const [shift, setShift] = useState<OrderShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isOpen = !!shift && !shift.closed_at;

  const loadShift = useCallback(async () => {
    const { data } = await supabase.current
      .from("order_shifts")
      .select(
        "id, opened_at, closed_at, opened_by:profiles!order_shifts_opened_by_fkey(full_name,email), closed_by:profiles!order_shifts_closed_by_fkey(full_name,email)",
      )
      .order("closed_at", { ascending: false, nullsFirst: true })
      .order("opened_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    setShift((data ?? null) as OrderShiftSummary | null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadShift();
    const client = supabase.current;
    const channel = client
      .channel("order-shift-sidebar")
      .on("postgres_changes", { event: "*", schema: "public", table: "order_shifts" }, () => {
        loadShift();
      })
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [loadShift]);

  function run(action: "open" | "close") {
    startTransition(async () => {
      const res = action === "open" ? await openOrderShift() : await closeOrderShift();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setError(null);
      toast.success(action === "open" ? "Shift opened" : "Shift closed");
      await loadShift();
      router.refresh();
    });
  }

  // Shown at the foot of the Orders navigation (level-1 footer, or under the
  // level-2 submenu): status badge, who opened/closed it and when, and the
  // one action that applies.
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-2)" }}>
        {showTitle && <Text weight="semiBold">Shift</Text>}
        {!loading && (
          <Badge variant="subtle" color={badgeColor(isOpen ? "open" : "closed")}>
            {isOpen ? "Open" : "Closed"}
          </Badge>
        )}
      </div>
      <Text size="body-small">
        {loading ? (
          "Checking shift…"
        ) : isOpen && shift ? (
          <>
            Opened by {personName(shift.opened_by)}
            <br />
            {formatDateTime(shift.opened_at)}
          </>
        ) : shift?.closed_at ? (
          <>
            Closed by {personName(shift.closed_by)}
            <br />
            {formatDateTime(shift.closed_at)}
          </>
        ) : (
          "No shift has been opened yet"
        )}
      </Text>
      {error && <Banner variant="danger">{error}</Banner>}
      {!loading && (
        <div>
          {isOpen ? (
            <Button variant="secondary" onClick={() => run("close")} isLoading={pending}>
              Close shift
            </Button>
          ) : (
            <Button variant="primary" onClick={() => run("open")} isLoading={pending}>
              Open shift
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
