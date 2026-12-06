"use client";

import { submitBookingOrder } from "@/app/actions/bookings";
import { OrderPicker, type OrderLine, type OrderMenu } from "./order-picker";

/** The customer's pre-order on their booking link. */
export function PublicOrder({ code, menu, initial, initialNote, pax, open }: { code: string; menu: OrderMenu; initial: OrderLine[]; initialNote: string; pax: number; open: boolean }) {
  return (
    <OrderPicker
      menu={menu}
      initial={initial}
      initialNote={initialNote}
      withNote
      pax={pax}
      readOnly={!open}
      submitLabel="Save order"
      savedText="Saved. You can change it until the day of your booking."
      onSubmit={(lines, note) => submitBookingOrder(code, { lines, note })}
    />
  );
}
