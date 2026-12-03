"use client";

import { type ReactNode } from "react";
import { Input, Text } from "@/pixel";

/*
 * Pieces shared by the related-record tables on an item's detail page
 * (details-page-format.md § C.4): a right-aligned toolbar (actions, then the
 * search) above the table, and the single muted line an empty tab shows.
 */

export function DetailTableToolbar({
  query,
  onQuery,
  label,
  actions,
}: {
  query: string;
  onQuery: (q: string) => void;
  /** Accessible name of the search field, e.g. "Search movements". */
  label: string;
  actions?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: "var(--mp-spacing-3)",
        flexWrap: "wrap",
      }}
    >
      <Input
        variant="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onClear={() => onQuery("")}
        aria-label={label}
        style={{ minWidth: 240, maxWidth: 320 }}
      />
      {/* Buttons sit at the far right, after the search (owner rule). */}
      {actions}
    </div>
  );
}

export function DetailTableEmpty({ children }: { children: ReactNode }) {
  return (
    <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
      {children}
    </Text>
  );
}

/** A region of a detail tab: toolbar, then the table or its empty line. */
export function DetailTableStack({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      {children}
    </div>
  );
}
