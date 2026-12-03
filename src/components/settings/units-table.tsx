"use client";

import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/pixel";
import { UnitRowActions } from "@/components/inventory/unit-row-actions";

const CONVERSION_LABEL: Record<string, string> = {
  g: "g ↔ kg",
  kg: "g ↔ kg",
  ml: "ml ↔ l",
  l: "ml ↔ l",
};

export type UnitRow = { code: string; is_system: boolean };

/** `canEdit` shows the custom units' ⋯ menu (Edit = rename; units have no Delete). */
export function UnitsTable({ units, canEdit }: { units: UnitRow[]; canEdit: boolean }) {
  return (
    <Table packed="beforeLast">
      <TableHead>
        <TableRow>
          <TableHeaderCell>Code</TableHeaderCell>
          <TableHeaderCell>Type</TableHeaderCell>
          <TableHeaderCell>Conversion</TableHeaderCell>
          {canEdit && <TableHeaderCell aria-label="Actions" />}
        </TableRow>
      </TableHead>
      <TableBody>
        {units.map((u) => (
          <TableRow key={u.code}>
            <TableCell>{u.code}</TableCell>
            <TableCell>{u.is_system ? "System" : "Custom"}</TableCell>
            <TableCell>{CONVERSION_LABEL[u.code] ?? "—"}</TableCell>
            {canEdit && (
              <TableCell align="right">{!u.is_system && <UnitRowActions code={u.code} />}</TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
