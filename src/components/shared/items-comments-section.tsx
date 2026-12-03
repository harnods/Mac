"use client";

import { useState, type ReactNode } from "react";
import { Tabs } from "@/pixel";

/**
 * A record's line items and its comments as two tabs (Items | Comments), in
 * the stage: 24px from the tabs to the content. The Items tab keeps its
 * toolbar (search, buttons) on the right above the table.
 */
export function ItemsCommentsSection({
  toolbar,
  comments,
  commentCount,
  children,
}: {
  toolbar?: ReactNode;
  comments: ReactNode;
  commentCount: number;
  children: ReactNode;
}) {
  const [tab, setTab] = useState<"items" | "comments">("items");
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
      <Tabs
        items={[
          { value: "items", label: "Items" },
          { value: "comments", label: commentCount ? `Comments (${commentCount})` : "Comments" },
        ]}
        value={tab}
        onChange={(v) => setTab(v as "items" | "comments")}
      />
      {tab === "items" ? (
        <div className="pxl-fill-col" style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          {toolbar && <div style={{ display: "flex", justifyContent: "flex-end" }}>{toolbar}</div>}
          {children}
        </div>
      ) : (
        comments
      )}
    </section>
  );
}
