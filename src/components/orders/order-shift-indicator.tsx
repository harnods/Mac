"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Text, badgeColor, toast } from "@/pixel";
import { formatDateTime } from "@/lib/format";
import { closeOrderShift, openOrderShift } from "@/app/actions/orders";

export type OrderShiftSummary = {
  id: string;
  opened_at: string;
  opened_by: { full_name: string | null; email: string } | null;
  closed_at: string | null;
  closed_by: { full_name: string | null; email: string } | null;
};

function personName(person: { full_name: string | null; email: string } | null) {
  if (!person) return "Unknown";
  return person.full_name || person.email.split("@")[0];
}

export function OrderShiftIndicator({ shift }: { shift: OrderShiftSummary | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isOpen = !!shift && !shift.closed_at;

  function run(action: "open" | "close") {
    startTransition(async () => {
      const res = action === "open" ? await openOrderShift() : await closeOrderShift();
      if (!res.ok) {
        // No field to show it next to (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(action === "open" ? "Shift opened" : "Shift closed");
      router.refresh();
    });
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
      <Badge color={badgeColor(isOpen ? "open" : "closed")}>{isOpen ? "Open" : "Closed"}</Badge>
      <Text as="span" size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
        {isOpen && shift ? (
          <>Opened by {personName(shift.opened_by)} · {formatDateTime(shift.opened_at)}</>
        ) : shift?.closed_at ? (
          <>
            Closed by {personName(shift.closed_by)} · {formatDateTime(shift.closed_at)} · Last opened by{" "}
            {personName(shift.opened_by)}
          </>
        ) : (
          <>No shift has been opened yet</>
        )}
      </Text>
      {isOpen ? (
        <Button variant="secondary" onClick={() => run("close")} isLoading={pending}>
          Close shift
        </Button>
      ) : (
        <Button onClick={() => run("open")} isLoading={pending}>
          Open shift
        </Button>
      )}
    </div>
  );
}
