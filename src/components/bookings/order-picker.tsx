"use client";

import { useMemo, useState, useTransition, type CSSProperties } from "react";
import { Banner, Button, FormControl, Icon, Input, Text, Textarea } from "@/pixel";
import { Minus, Plus } from "@/pixel/icons";
import { formatRp } from "@/lib/format";
import { estimate, overBudget, splitPay, type PaySettings } from "@/lib/bookings";

/** One orderable row: a product, or one variant of it (Americano · Iced). */
export type OrderOption = { key: string; product_id: string; variant_id: string | null; name: string; detail: string | null; price: number };
export type OrderMenu = { section: string; groups: { title: string; options: OrderOption[] }[] }[];
export type OrderLine = { product_id: string; variant_id: string | null; qty: number };

const keyOf = (l: { product_id: string; variant_id: string | null }) => `${l.product_id}:${l.variant_id ?? ""}`;
const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };

/**
 * One guest's order on a booking: their name, the menu by section with a
 * − qty + stepper per product (or per variant), a note, and the estimate kept
 * in view. Used by the guests' link and by the back office.
 */
export function OrderPicker({
  menu,
  initial,
  initialNote = "",
  initialName = "",
  nameLabel = "Your name",
  readOnly = false,
  submitLabel,
  removeLabel,
  savedText = "Saved.",
  pay,
  guestPaysLabel = "You pay",
  onSubmit,
}: {
  menu: OrderMenu;
  initial: OrderLine[];
  initialNote?: string;
  initialName?: string;
  nameLabel?: string;
  readOnly?: boolean;
  submitLabel: string;
  /** Shown instead of submitLabel when everything is taken out of a saved order (saving then removes it). */
  removeLabel?: string;
  savedText?: string;
  /** Who pays: shows the organizer's share and the guest's under the estimate (and holds an order over a hard budget). */
  pay?: PaySettings;
  guestPaysLabel?: string;
  onSubmit: (lines: OrderLine[], note: string, name: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [qty, setQty] = useState<Map<string, number>>(() => new Map(initial.map((l) => [keyOf(l), l.qty])));
  const [note, setNote] = useState(initialNote);
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, start] = useTransition();
  const options = useMemo(() => new Map(menu.flatMap((s) => s.groups.flatMap((g) => g.options)).map((o) => [o.key, o])), [menu]);

  const chosen = [...qty.entries()].filter(([k, q]) => q > 0 && options.has(k)).map(([k, q]) => ({ option: options.get(k)!, qty: q }));
  const est = estimate(chosen.map((c) => ({ qty: c.qty, unitPrice: c.option.price })));
  const count = chosen.reduce((s, c) => s + c.qty, 0);
  const split = pay && pay.mode !== "guest" ? splitPay(est.total, pay) : null;
  const over = !!pay && overBudget(est.total, pay);

  const change = (k: string, delta: number) => {
    setSaved(false);
    setQty((m) => {
      const next = new Map(m);
      next.set(k, Math.max(0, (next.get(k) ?? 0) + delta));
      return next;
    });
  };

  function submit() {
    setError(null);
    if (!name.trim()) {
      setNameError("Enter a name");
      document.getElementById("order-name")?.focus();
      return;
    }
    if (over) {
      setError(`Over the budget of ${formatRp(pay?.budget ?? 0)} per guest. Take something out.`);
      return;
    }
    if (!count && !removeLabel) {
      setError("Pick at least one item.");
      return;
    }
    start(async () => {
      const r = await onSubmit(
        chosen.map((c) => ({ product_id: c.option.product_id, variant_id: c.option.variant_id, qty: c.qty })),
        note,
        name.trim(),
      );
      if (!r.ok) setError(r.error);
      else setSaved(true);
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
      {!readOnly && (
        <FormControl label={nameLabel} htmlFor="order-name" isRequired isInvalid={!!nameError} errorMessage={nameError}>
          <Input
            id="order-name"
            isFullWidth
            isInvalid={!!nameError}
            value={name}
            maxLength={80}
            autoComplete="given-name"
            onChange={(e) => {
              setName(e.target.value);
              setNameError("");
              setSaved(false);
            }}
          />
        </FormControl>
      )}
      {menu.map((s) => (
        <section key={s.section} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          <Text as="h2" size="h2" weight="semiBold">
            {s.section}
          </Text>
          {s.groups.map((g) => (
            <div key={g.title}>
              <Text as="h3" size="body-small" weight="semiBold" style={{ ...muted, textTransform: "uppercase", letterSpacing: ".08em", margin: "var(--mp-spacing-3) 0 var(--mp-spacing-1)" }}>
                {g.title}
              </Text>
              {g.options.map((o) => {
                const q = qty.get(o.key) ?? 0;
                return (
                  <div
                    key={o.key}
                    style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", padding: "var(--mp-spacing-3) 0", borderBottom: "1px solid var(--mp-colors-border-default)" }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Text as="div" weight="semiBold">
                        {o.name}
                      </Text>
                      {o.detail && (
                        <Text as="div" size="body-small" style={muted}>
                          {o.detail}
                        </Text>
                      )}
                      <Text as="div" size="body-small">
                        {formatRp(o.price)}
                      </Text>
                    </div>
                    {readOnly ? (
                      q > 0 && <Text weight="semiBold">× {q}</Text>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                        {q > 0 && (
                          <>
                            <Button variant="secondary" iconOnly aria-label={`One less ${o.name}`} onClick={() => change(o.key, -1)}>
                              <Icon size="sm">
                                <Minus />
                              </Icon>
                            </Button>
                            <Text weight="semiBold" style={{ minWidth: 24, textAlign: "center" }}>
                              {q}
                            </Text>
                          </>
                        )}
                        <Button variant="secondary" iconOnly aria-label={`One more ${o.name}`} onClick={() => change(o.key, 1)}>
                          <Icon size="sm">
                            <Plus />
                          </Icon>
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      ))}

      {!readOnly && (
        <FormControl label="Note for the kitchen" htmlFor="order-note" maxLength={1000} valueLength={note.length}>
          <Textarea id="order-note" rows={3} isFullWidth value={note} onChange={(e) => { setNote(e.target.value); setSaved(false); }} maxLength={1000} />
        </FormControl>
      )}

      {/* The estimate, always in view at the bottom. */}
      <div
        style={{
          position: "sticky",
          bottom: 0,
          zIndex: 2,
          background: "var(--mp-colors-background-stage)",
          borderTop: "1px solid var(--mp-colors-border-default)",
          padding: "var(--mp-spacing-3) 0 calc(var(--mp-spacing-3) + env(safe-area-inset-bottom))",
          display: "flex",
          flexDirection: "column",
          gap: "var(--mp-spacing-2)",
        }}
      >
        {error && <Banner variant="danger">{error}</Banner>}
        {saved && <Banner variant="success">{savedText}</Banner>}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Text as="div" size="body-small" style={muted}>
              {count ? `${count} item${count === 1 ? "" : "s"}` : "Nothing picked yet"}
              {count > 0 && ` · ${formatRp(est.subtotal)} + service ${formatRp(est.serviceCharge)} + tax ${formatRp(est.tax)}`}
            </Text>
            <Text as="div" weight="semiBold">
              Estimate {formatRp(est.total)}
            </Text>
            {split && count > 0 && (
              <Text as="div" size="body-small" style={over ? { color: "var(--mp-colors-text-danger)" } : undefined}>
                {over
                  ? `Over the budget of ${formatRp(pay?.budget ?? 0)} by ${formatRp(est.total - (pay?.budget ?? 0))}`
                  : `Organizer pays ${formatRp(split.organizer)} · ${guestPaysLabel} ${formatRp(split.guest)}`}
              </Text>
            )}
          </div>
          {!readOnly && (
            <Button onClick={submit} isLoading={saving} variant={!count && removeLabel ? "danger" : "primary"}>
              {!count && removeLabel ? removeLabel : submitLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
