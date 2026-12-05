"use client";

import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
import { UnitRowActions } from "@/components/inventory/unit-row-actions";

/** `conversion`: the pair the unit converts within ("g ↔ kg"), or null. */
export type UnitRow = { code: string; is_system: boolean; conversion: string | null };

/** `canEdit` shows the custom units' ⋯ menu (Edit = rename; units have no Delete). */
export function UnitsTable({ units, canEdit }: { units: UnitRow[]; canEdit: boolean }) {
  return (
    <Table packed="beforeLast">
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="code" type="text">Code</UrlSortHead></TableHeaderCell>
          <TableHeaderCell><UrlSortHead colKey="type" type="text">Type</UrlSortHead></TableHeaderCell>
          <TableHeaderCell><UrlSortHead colKey="conversion" type="text">Conversion</UrlSortHead></TableHeaderCell>
          {canEdit && <TableHeaderCell aria-label="Actions" />}
        </TableRow>
      </TableHead>
      <TableBody>
        {units.map((u) => (
          <TableRow key={u.code}>
            <TableCell>{u.code}</TableCell>
            <TableCell>{u.is_system ? "System" : "Custom"}</TableCell>
            <TableCell>{u.conversion ?? "—"}</TableCell>
            {canEdit && (
              <TableCell align="right">{!u.is_system && <UnitRowActions code={u.code} />}</TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
