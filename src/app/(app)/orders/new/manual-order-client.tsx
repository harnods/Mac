"use client";

import { useMemo, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  Divider,
  EmptyState,
  FormControl,
  Icon,
  Input,
  Tabs,
  Tag,
  Text,
  Textarea,
  Tooltip,
  toast,
} from "@/pixel";
import { Minus, Plus, Trash2 } from "@/pixel/icons";
import { formatRp } from "@/lib/format";
import { calculateOrderCharges, formatRate, PBJT_RATE, SERVICE_CHARGE_RATE } from "@/lib/order-charges";
import { createCustomerOrder } from "@/app/actions/orders";

export type ManualItem = { id: string; name: string; price: number; imageUrl: string | null };
export type ManualCategory = { name: string; items: ManualItem[] };
export type TableInfo = { id: string; name: string; code: string };

const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });
const spread: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-3)",
};
const surface: CSSProperties = {
  border: "var(--mp-border-widths-sm) solid var(--pxl-border-default)",
  borderRadius: "var(--pxl-radius-md)",
  background: "var(--mp-colors-background-surface)",
};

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

/** − qty + : two 36px icon buttons around the count. */
function QtyStepper({ name, qty, onChange }: { name: string; qty: number; onChange: (delta: number) => void }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
      <Tooltip content="Kurangi">
        <Button variant="secondary" iconOnly aria-label={`Kurangi ${name}`} onClick={() => onChange(-1)}>
          <Icon size="sm">
            <Minus />
          </Icon>
        </Button>
      </Tooltip>
      <Text as="span" size="body" weight="semiBold" style={{ minWidth: "var(--mp-sizes-6)", textAlign: "center" }}>
        {qty}
      </Text>
      <Tooltip content="Tambah">
        <Button variant="secondary" iconOnly aria-label={`Tambah ${name}`} onClick={() => onChange(1)}>
          <Icon size="sm">
            <Plus />
          </Icon>
        </Button>
      </Tooltip>
    </span>
  );
}

/**
 * Manual order for one table: the menu (search + category tabs + product
 * tiles) on the left, the cart with charges, note and submit on the right.
 */
export function ManualOrderClient({
  categories,
  table,
}: {
  categories: ManualCategory[];
  table: TableInfo;
}) {
  const router = useRouter();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [q, setQ] = useState("");
  const [activeCat, setActiveCat] = useState<string>("all");
  const [submitting, startSubmit] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);

  const allItems = useMemo(
    () => Object.fromEntries(categories.flatMap((c) => c.items).map((i) => [i.id, i])),
    [categories],
  );

  const setQty = (id: string, delta: number) =>
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      const copy = { ...prev };
      if (next === 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });

  const filteredCategories = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return categories
      .filter((c) => activeCat === "all" || c.name === activeCat)
      .map((c) => ({
        ...c,
        items: needle ? c.items.filter((i) => i.name.toLowerCase().includes(needle)) : c.items,
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, q, activeCat]);

  const lines = Object.entries(cart);
  const totalQty = lines.reduce((s, [, qty]) => s + qty, 0);
  const subtotal = lines.reduce((s, [id, qty]) => s + (allItems[id]?.price ?? 0) * qty, 0);
  const charges = calculateOrderCharges(subtotal);

  function placeOrder() {
    if (totalQty === 0) return;
    setServerError(null);
    startSubmit(async () => {
      const res = await createCustomerOrder({
        tableId: table.id,
        notes: notes.trim() || undefined,
        items: lines.map(([item_id, qty]) => ({ item_id, qty })),
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(`Order ${res.orderNumber} dibuat untuk ${table.name}`);
      router.push("/orders");
      router.refresh();
    });
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "var(--mp-spacing-6)" }}>
      {/* ── Menu ─────────────────────────────────────────── */}
      <div style={{ ...stack("var(--mp-spacing-4)"), flex: "1 1 var(--mp-sizes-sm)", minWidth: 0 }}>
        <Input
          variant="search"
          isFullWidth
          aria-label="Cari menu"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ("")}
        />

        {/* Tabs in the stage: 24px to their content (owner rule). */}
        <div style={stack("var(--mp-spacing-6)")}>
          <Tabs
            value={activeCat}
            onChange={setActiveCat}
            items={[{ value: "all", label: "Semua" }, ...categories.map((c) => ({ value: c.name, label: c.name }))]}
          />
          <div style={stack("var(--mp-spacing-4)")}>
            {filteredCategories.length === 0 ? (
              <EmptyState inline title="No results found" description="Tidak ada produk yang cocok." />
            ) : (
              filteredCategories.map((cat) => (
                <section key={cat.name} style={stack("var(--mp-spacing-3)")}>
                  <Text as="h2" size="h3" weight="semiBold">
                    {cat.name}
                  </Text>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(var(--mp-spacing-40), 1fr))",
                      gap: "var(--mp-spacing-2)",
                    }}
                  >
                    {cat.items.map((item) => {
                      const qty = cart[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          style={{
                            ...surface,
                            ...stack("var(--mp-spacing-2)"),
                            padding: "var(--mp-spacing-2)",
                            borderColor: qty > 0 ? "var(--pxl-selected-border)" : "var(--pxl-border-default)",
                          }}
                        >
                          <div
                            style={{
                              aspectRatio: "1 / 1",
                              width: "100%",
                              overflow: "hidden",
                              borderRadius: "var(--pxl-radius-sm)",
                              background: "var(--mp-colors-background-neutral-subtle)",
                            }}
                          >
                            {item.imageUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            )}
                          </div>
                          <Text as="span" size="body" weight="semiBold">
                            {item.name}
                          </Text>
                          <Text as="span" size="body" style={secondary}>
                            {item.price > 0 ? formatRp(item.price) : "—"}
                          </Text>
                          {qty > 0 ? (
                            <QtyStepper name={item.name} qty={qty} onChange={(d) => setQty(item.id, d)} />
                          ) : (
                            <Button variant="secondary" onClick={() => setQty(item.id, 1)}>
                              Tambah
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── Cart ─────────────────────────────────────────── */}
      <div
        style={{
          ...surface,
          flex: "0 1 var(--mp-sizes-sm)",
          minWidth: 0,
          position: "sticky",
          top: "var(--mp-spacing-4)",
        }}
      >
        <div style={{ ...spread, padding: "var(--mp-spacing-3) var(--mp-spacing-4)" }}>
          <Text as="h2" size="h3" weight="semiBold">
            Pesanan
          </Text>
          <Tag size="sm">{totalQty}</Tag>
        </div>
        <Divider />

        {lines.length === 0 ? (
          <EmptyState inline title="Pesanan kosong" description="Pilih menu untuk mulai pesanan." />
        ) : (
          <>
            <div style={{ ...stack("var(--mp-spacing-3)"), padding: "var(--mp-spacing-3) var(--mp-spacing-4)", maxHeight: "45vh", overflowY: "auto" }}>
              {lines.map(([id, qty]) => {
                const item = allItems[id];
                if (!item) return null;
                return (
                  <div key={id} style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                    <div style={{ ...stack("var(--mp-spacing-1)"), flex: 1, minWidth: 0 }}>
                      <Text as="span" size="body" weight="semiBold">
                        {item.name}
                      </Text>
                      <Text as="span" size="body-small" style={secondary}>
                        {item.price > 0 ? `${formatRp(item.price)} × ${qty}` : "—"}
                      </Text>
                    </div>
                    <QtyStepper name={item.name} qty={qty} onChange={(d) => setQty(id, d)} />
                    <Text as="span" size="body" style={{ minWidth: "var(--mp-sizes-20)", textAlign: "right", whiteSpace: "nowrap" }}>
                      {item.price > 0 ? formatRp(item.price * qty) : "—"}
                    </Text>
                  </div>
                );
              })}
            </div>
            <Divider />
            <div style={{ ...stack("var(--mp-spacing-2)"), padding: "var(--mp-spacing-3) var(--mp-spacing-4)" }}>
              <AmountRow label="Subtotal" value={charges.subtotal} />
              <AmountRow label={`Service charge (${formatRate(SERVICE_CHARGE_RATE)})`} value={charges.serviceCharge} />
              <AmountRow label={`PBJT (${formatRate(PBJT_RATE)})`} value={charges.taxTotal} />
              <Divider />
              <AmountRow label="Total" value={charges.total} strong />
            </div>

            <div style={{ ...stack("var(--mp-spacing-3)"), padding: "0 var(--mp-spacing-4) var(--mp-spacing-4)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl label="Catatan" htmlFor="manual-order-notes">
                <Textarea
                  id="manual-order-notes"
                  isFullWidth
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </FormControl>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "var(--mp-spacing-2)" }}>
                <Tooltip content="Kosongkan">
                  <Button variant="ghost" iconOnly aria-label="Kosongkan pesanan" onClick={() => setCart({})}>
                    <Icon size="sm">
                      <Trash2 />
                    </Icon>
                  </Button>
                </Tooltip>
                <Button onClick={placeOrder} isLoading={submitting}>
                  {`Buat pesanan · ${formatRp(charges.total)}`}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
