"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button, Text } from "@/pixel";
import { formatRp } from "@/lib/format";
import { estimate, payLine, splitPay, type PaySettings } from "@/lib/bookings";
import { submitGuestOrder, type PublicGuestOrder } from "@/app/actions/bookings";
import { OrderPicker, type OrderMenu } from "./order-picker";

type Mine = { id: string; token: string };
const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };

/** The orders this phone saved on a booking (id and edit token), kept in the browser. */
function storageKey(code: string) {
  return `booking-orders:${code}`;
}
function readMine(code: string): Mine[] {
  try {
    const v = JSON.parse(localStorage.getItem(storageKey(code)) ?? "[]");
    return Array.isArray(v) ? v.filter((m) => m && typeof m.id === "string" && typeof m.token === "string") : [];
  } catch {
    return [];
  }
}
function writeMine(code: string, mine: Mine[]) {
  try {
    localStorage.setItem(storageKey(code), JSON.stringify(mine));
  } catch {
    // Private mode: the order is saved, this phone just can't change it later.
  }
}

/**
 * The guests' side of a booking link: everyone's orders so far with the
 * group's estimate, and a form to add your own (or change one saved on this
 * phone). The link can be passed around the group, so each guest picks their
 * own; the admin checks the list with the booker before the day.
 */
export function PublicOrder({ code, menu, orders, pax, open, pay }: { code: string; menu: OrderMenu; orders: PublicGuestOrder[]; pax: number; open: boolean; pay: PaySettings }) {
  const router = useRouter();
  const [mine, setMine] = useState<Mine[]>([]);
  // The order being changed (null: a new one), and a key that resets the form when it switches.
  const [target, setTarget] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [copied, setCopied] = useState(false);

  const names = useMemo(() => new Map(menu.flatMap((s) => s.groups.flatMap((g) => g.options)).map((o) => [o.key, o.name])), [menu]);
  const mineIds = new Set(mine.map((m) => m.id));
  const editing = target ? orders.find((o) => o.id === target) ?? null : null;
  const group = estimate(orders.flatMap((o) => o.items.map((i) => ({ qty: i.qty, unitPrice: i.unit_price }))));
  const orderTotal = (o: PublicGuestOrder) => estimate(o.items.map((i) => ({ qty: i.qty, unitPrice: i.unit_price }))).total;
  const organizerTotal = orders.reduce((s, o) => s + splitPay(orderTotal(o), pay).organizer, 0);

  // What this phone saved before is only known in the browser; open the latest one to change.
  useEffect(() => {
    const saved = readMine(code).filter((m) => orders.some((o) => o.id === m.id));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(saved);
    if (saved.length) {
      setTarget(saved[saved.length - 1].id);
      setFormKey((k) => k + 1);
    }
    // Only on first load: later the list changes because this phone saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function switchTo(id: string | null) {
    setTarget(id);
    setFormKey((k) => k + 1);
    document.getElementById("your-order")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Pick your order", url });
      } catch {
        // Closed the share sheet.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
      {pay.mode !== "guest" && <Banner variant="info">{payLine(pay, formatRp)}</Banner>}

      {open && (
        <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", flexWrap: "wrap" }}>
          <Text style={{ ...muted, flex: "1 1 240px" }}>Coming as a group? Share this link so everyone picks their own order.</Text>
          <Button variant="secondary" onClick={share}>
            {copied ? "Link copied" : "Share link"}
          </Button>
        </div>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--mp-spacing-3)" }}>
          <Text as="h2" size="h2" weight="semiBold">
            Orders
          </Text>
          <Text size="body-small" style={muted}>
            {orders.length} of {pax} guest{pax === 1 ? "" : "s"}
          </Text>
        </div>
        {orders.length === 0 ? (
          <Text style={muted}>{open ? "No orders yet. Add yours below." : "Nothing was ordered."}</Text>
        ) : (
          <div>
            {orders.map((o) => {
              const own = mineIds.has(o.id);
              const total = orderTotal(o);
              const split = splitPay(orderTotal(o), pay);
              const line = { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "var(--mp-spacing-3)" } as const;
              return (
                <div
                  key={o.id}
                  style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)", padding: "var(--mp-spacing-3) 0", borderBottom: "1px solid var(--mp-colors-border-default)" }}
                >
                  <div style={{ ...line, alignItems: "center", minHeight: 32 }}>
                    <Text as="div" weight="semiBold">
                      {o.guest_name}
                      {own && <span style={{ ...muted, fontWeight: 400 }}> (you)</span>}
                    </Text>
                    {own && open && target !== o.id && (
                      <Button variant="ghost" onClick={() => switchTo(o.id)}>
                        Change
                      </Button>
                    )}
                  </div>
                  {o.items.map((i) => (
                    <div key={`${i.product_id}:${i.variant_id ?? ""}`} style={line}>
                      <Text size="body-small">
                        {i.qty}× {names.get(`${i.product_id}:${i.variant_id ?? ""}`) ?? "An item no longer on the menu"}
                      </Text>
                      <Text size="body-small" style={{ whiteSpace: "nowrap" }}>
                        {formatRp(i.qty * i.unit_price)}
                      </Text>
                    </div>
                  ))}
                  {o.note && (
                    <Text as="div" size="body-small" style={{ ...muted, whiteSpace: "pre-wrap" }}>
                      {o.note}
                    </Text>
                  )}
                  <div style={line}>
                    <Text size="body-small" style={muted}>
                      With service and tax
                    </Text>
                    <Text weight="semiBold" style={{ whiteSpace: "nowrap" }}>
                      {formatRp(total)}
                    </Text>
                  </div>
                  {pay.mode !== "guest" && (
                    <div style={line}>
                      <Text size="body-small" style={muted}>
                        {own ? "You pay" : `${o.guest_name} pays`}
                      </Text>
                      <Text size="body-small" style={{ whiteSpace: "nowrap" }}>
                        {split.guest ? formatRp(split.guest) : "Nothing, the organizer covers it"}
                      </Text>
                    </div>
                  )}
                </div>
              );
            })}
            <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--mp-spacing-3)", paddingTop: "var(--mp-spacing-3)" }}>
              <Text size="body-small" style={muted}>
                Group estimate, with service {formatRp(group.serviceCharge)} and tax {formatRp(group.tax)}
              </Text>
              <Text weight="semiBold" style={{ whiteSpace: "nowrap" }}>
                {formatRp(group.total)}
              </Text>
            </div>
            {pay.mode !== "guest" && (
              <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--mp-spacing-3)", paddingTop: "var(--mp-spacing-1)" }}>
                <Text size="body-small" style={muted}>
                  Organizer pays {formatRp(organizerTotal)}, guests pay {formatRp(group.total - organizerTotal)}
                </Text>
              </div>
            )}
          </div>
        )}
      </section>

      {open && (
        <section id="your-order" style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)", scrollMarginTop: "var(--mp-spacing-4)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-3)", flexWrap: "wrap" }}>
            <Text as="h2" size="h2" weight="semiBold">
              {editing ? `Change ${editing.guest_name}'s order` : "Add your order"}
            </Text>
            {editing && (
              <Button variant="ghost" onClick={() => switchTo(null)}>
                Add another order
              </Button>
            )}
          </div>
          <OrderPicker
            key={formKey}
            menu={menu}
            initial={editing?.items ?? []}
            initialNote={editing?.note ?? ""}
            initialName={editing?.guest_name ?? ""}
            submitLabel={editing ? "Save changes" : "Add my order"}
            removeLabel={editing ? "Remove my order" : undefined}
            savedText="Saved. You can change it from this phone until the day of the booking."
            pay={pay}
            onSubmit={async (lines, note, name) => {
              const own = target ? mine.find((m) => m.id === target) : undefined;
              const r = await submitGuestOrder(code, { orderId: own?.id ?? null, token: own?.token ?? null, name, note, lines });
              if (!r.ok) return r;
              let next = mine;
              if (r.id && r.token && !own) {
                next = [...mine, { id: r.id, token: r.token }];
                setTarget(r.id);
              } else if (!r.id && own) {
                next = mine.filter((m) => m.id !== own.id);
                switchTo(null);
              }
              setMine(next);
              writeMine(code, next);
              router.refresh();
              return { ok: true };
            }}
          />
        </section>
      )}
    </div>
  );
}
