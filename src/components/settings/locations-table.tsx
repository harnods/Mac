"use client";

import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
import { LocationRowActions } from "@/components/inventory/location-row-actions";

export type LocationRow = { id: string; name: string; itemCount: number };

/** Each row's ⋯ menu shows Edit with `canEdit` and Delete with `canDelete`. */
export function LocationsTable({
  locations,
  canEdit,
  canDelete,
}: {
  locations: LocationRow[];
  canEdit: boolean;
  canDelete: boolean;
}) {
  const hasActions = canEdit || canDelete;
  return (
    <Table packed="beforeLast">
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="name" type="text">Name</UrlSortHead></TableHeaderCell>
          <TableHeaderCell align="right"><UrlSortHead colKey="items" type="number">Items</UrlSortHead></TableHeaderCell>
          {hasActions && <TableHeaderCell aria-label="Actions" />}
        </TableRow>
      </TableHead>
      <TableBody>
        {locations.map((l) => (
          <TableRow key={l.id}>
            <TableCell>{l.name}</TableCell>
            <TableCell align="right">{l.itemCount}</TableCell>
            {hasActions && (
              <TableCell align="right">
                <LocationRowActions id={l.id} name={l.name} canEdit={canEdit} canDelete={canDelete} />
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
