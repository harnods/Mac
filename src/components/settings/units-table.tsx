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

export function UnitsTable({ units, isAdmin }: { units: UnitRow[]; isAdmin: boolean }) {
  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Code</TableHeaderCell>
          <TableHeaderCell>Type</TableHeaderCell>
          <TableHeaderCell>Conversion</TableHeaderCell>
          {isAdmin && <TableHeaderCell aria-label="Actions" />}
        </TableRow>
      </TableHead>
      <TableBody>
        {units.map((u) => (
          <TableRow key={u.code}>
            <TableCell>{u.code}</TableCell>
            <TableCell>{u.is_system ? "System" : "Custom"}</TableCell>
            <TableCell>{CONVERSION_LABEL[u.code] ?? "—"}</TableCell>
            {isAdmin && (
              <TableCell align="right">{!u.is_system && <UnitRowActions code={u.code} />}</TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
