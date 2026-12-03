import type { Updater } from "@/lib/supabase/types";

/** One item row of a stock adjustment, as stored. */
export type AdjustmentLine = {
  id: string;
  batch_id: string;
  number: number;
  direction: "in" | "out";
  qty: number;
  unit: string;
  reason: string | null;
  note: string | null;
  adjustment_date: string;
  created_at: string;
  item: { name: string } | null;
  creator: Updater | null;
};

/** One stock adjustment (everything saved together) for the list. */
export type AdjustmentRecord = {
  id: string; // the batch id
  number: number;
  direction: "in" | "out";
  reason: string | null;
  note: string | null;
  adjustment_date: string;
  created_at: string;
  creator: Updater | null;
  itemNames: string[];
};

/** Group item rows into adjustments, newest first (rows come newest first). */
export function groupAdjustments(lines: AdjustmentLine[]): AdjustmentRecord[] {
  const byBatch = new Map<string, AdjustmentRecord>();
  for (const line of lines) {
    const existing = byBatch.get(line.batch_id);
    if (existing) {
      // Rows come newest first: put each earlier row in front (saved order).
      existing.itemNames.unshift(line.item?.name ?? "Deleted item");
      continue;
    }
    byBatch.set(line.batch_id, {
      id: line.batch_id,
      number: line.number,
      direction: line.direction,
      reason: line.reason,
      note: line.note,
      adjustment_date: line.adjustment_date,
      created_at: line.created_at,
      creator: line.creator,
      itemNames: [line.item?.name ?? "Deleted item"],
    });
  }
  return [...byBatch.values()];
}
