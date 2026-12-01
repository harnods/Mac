"use client";

import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/pixel";
import { LocationRowActions } from "@/components/inventory/location-row-actions";

export type LocationRow = { id: string; name: string; itemCount: number };

export function LocationsTable({ locations, isAdmin }: { locations: LocationRow[]; isAdmin: boolean }) {
  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell align="right">Items</TableHeaderCell>
          {isAdmin && <TableHeaderCell aria-label="Actions" />}
        </TableRow>
      </TableHead>
      <TableBody>
        {locations.map((l) => (
          <TableRow key={l.id}>
            <TableCell>{l.name}</TableCell>
            <TableCell align="right">{l.itemCount}</TableCell>
            {isAdmin && (
              <TableCell align="right">
                <LocationRowActions id={l.id} name={l.name} />
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
