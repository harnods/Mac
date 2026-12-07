"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  DatePicker,
  FormActions,
  FormControl,
  FormLayout,
  FormSection,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Textarea,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { formatNum, parseDecimal } from "@/lib/units";
import { receivePurchaseOrder } from "@/app/actions/purchasing";

export type ReceiveLine = { id: string; name: string; qty_ordered: number | null; unit: string };

type Row = { id: string; qty: string; cost: string };

/**
 * Receive a purchase order: the date it came in, then per item what came in
 * (the ordered qty to start with; 0 when it didn't come) and what it cost in
 * all. Saving adds the stock and marks the order received.
 */
export function ReceiveForm({ id, lines, initialNote, today }: { id: string; lines: ReceiveLine[]; initialNote: string; today: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [date, setDate] = useState(today);
  const [note, setNote] = useState(initialNote);
  const [rows, setRows] = useState<Row[]>(lines.map((l) => ({ id: l.id, qty: l.qty_ordered != null ? String(l.qty_ordered) : "", cost: "" })));
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const qtyOf = (r: Row) => (r.qty.trim() ? parseDecimal(r.qty) : null);
  const qtyInvalid = (r: Row) => qtyOf(r) == null || (qtyOf(r) ?? 0) < 0;
  // A cost is needed for what came in, so the purchase cost stays right.
  const costInvalid = (r: Row) => (qtyOf(r) ?? 0) > 0 && !r.cost.trim();
  const update = (rowId: string, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));

  function submit() {
    setSubmitted(true);
    setServerError(null);
    if (!date || rows.some((r) => qtyInvalid(r) || costInvalid(r))) return;
    start(async () => {
      const res = await receivePurchaseOrder(id, {
        received_on: date,
        note: note.trim() || null,
        items: rows.map((r) => ({ id: r.id, qty_received: qtyOf(r), cost_total: (qtyOf(r) ?? 0) > 0 ? parseDecimal(r.cost) : null })),
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Purchase order received");
      router.push(`/purchasing/purchases/${id}`);
      router.refresh();
    });
  }

  return (
    <FormLayout
      isFullWidth
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Receiving">
        <div style={{ maxWidth: "var(--form-max-width)", display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
          <FormControl label="Received on" htmlFor="received-on" isRequired isInvalid={submitted && !date} errorMessage="Choose the date it came in">
            <DatePicker id="received-on" value={date} onChange={setDate} isInvalid={submitted && !date} />
          </FormControl>
          <FormControl label="Note" htmlFor="receive-note" maxLength={500} valueLength={note.length}>
            <Textarea id="receive-note" rows={2} isFullWidth value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </FormControl>
        </div>
      </FormSection>

      <FormSection title="Items received">
        <Table boxed>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Item</TableHeaderCell>
              <TableHeaderCell align="right">Ordered</TableHeaderCell>
              <TableHeaderCell>Received</TableHeaderCell>
              <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              <TableHeaderCell>Cost</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((l) => {
              const r = rows.find((x) => x.id === l.id)!;
              const badQty = submitted && qtyInvalid(r);
              const badCost = submitted && costInvalid(r);
              return (
                <TableRow key={l.id}>
                  <TableCell>{l.name}</TableCell>
                  <TableCell align="right">{l.qty_ordered != null ? formatNum(Number(l.qty_ordered)) : "—"}</TableCell>
                  <TableCell>
                    <FormControl isInvalid={badQty} errorMessage="Enter what came in (0 if nothing)">
                      <Input
                        aria-label={`Received qty of ${l.name}`}
                        inputMode="decimal"
                        value={r.qty}
                        isInvalid={badQty}
                        onChange={(e) => update(l.id, { qty: cleanDecimal(e.target.value) })}
                        style={{ width: "var(--mp-spacing-32)" }}
                      />
                    </FormControl>
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{l.unit}</TableCell>
                  <TableCell>
                    <FormControl isInvalid={badCost} errorMessage="Enter what it cost in all">
                      <Input
                        aria-label={`Total cost of ${l.name}`}
                        prefix="Rp"
                        inputMode="decimal"
                        value={r.cost}
                        isInvalid={badCost}
                        onChange={(e) => update(l.id, { cost: cleanDecimal(e.target.value) })}
                        style={{ width: "var(--mp-spacing-40)" }}
                      />
                    </FormControl>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          Receive
        </Button>
      </FormActions>
    </FormLayout>
  );
}
