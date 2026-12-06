"use client";

import { useRouter } from "next/navigation";
import { saveBookingItems } from "@/app/actions/bookings";
import { OrderPicker, type OrderLine, type OrderMenu } from "./order-picker";

/** The back office changes a booking's pre-order (for a customer who ordered by phone). */
export function AdminOrder({ id, menu, initial, pax }: { id: string; menu: OrderMenu; initial: OrderLine[]; pax: number }) {
  const router = useRouter();
  return (
    <OrderPicker
      menu={menu}
      initial={initial}
      pax={pax}
      submitLabel="Save pre-order"
      onSubmit={async (lines) => {
        const r = await saveBookingItems(id, lines);
        if (r.ok) {
          router.push(`/bookings/${id}`);
          router.refresh();
          return { ok: true };
        }
        return r;
      }}
    />
  );
}
