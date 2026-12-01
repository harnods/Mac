"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Input, Popover, PopoverListItem, Text, badgeColor } from "@/pixel";
import { ChevronDown } from "@/pixel/icons";

export type CrewOption = { id: string; name: string; status: "active" | "inactive" | "resigned" };

const STATUS_LABEL: Record<CrewOption["status"], string> = {
  active: "Active",
  inactive: "Inactive",
  resigned: "Resigned",
};

/**
 * Jump to another crew from the detail page's title bar: a secondary
 * "Switch crew" button opening a searchable Popover list. With no search it
 * lists active crew; searching spans inactive and resigned crew too.
 */
export function CrewSwitcher({ currentId, crew }: { currentId: string; name?: string; crew: CrewOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const list = (q ? crew.filter((c) => c.name.toLowerCase().includes(q)) : crew.filter((c) => c.status === "active"))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  function close() {
    setOpen(false);
    setQuery("");
  }

  return (
    <Popover
      isOpen={open}
      onClose={close}
      placement="bottom-end"
      minWidth={288}
      trigger={
        <Button
          variant="secondary"
          rightIcon={<ChevronDown size={16} aria-hidden="true" />}
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
        >
          Switch crew
        </Button>
      }
    >
      <div style={{ padding: "var(--mp-spacing-2) var(--mp-spacing-3)" }}>
        <Input
          variant="search"
          aria-label="Search crew"
          value={query}
          autoFocus
          isFullWidth
          onChange={(e) => setQuery(e.target.value)}
          onClear={() => setQuery("")}
        />
      </div>
      <div style={{ maxHeight: "var(--mp-sizes-65)", overflowY: "auto" }}>
        {list.length === 0 ? (
          <div style={{ padding: "var(--mp-spacing-2) var(--mp-spacing-4)" }}>
            <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
              No crew found
            </Text>
          </div>
        ) : (
          list.map((c) => (
            <PopoverListItem
              key={c.id}
              isActive={c.id === currentId}
              onClick={() => {
                close();
                if (c.id !== currentId) router.push(`/hr/crew/${c.id}`);
              }}
            >
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "var(--mp-spacing-2)",
                  width: "100%",
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                {c.status !== "active" && <Badge color={badgeColor(c.status)}>{STATUS_LABEL[c.status]}</Badge>}
              </span>
            </PopoverListItem>
          ))
        )}
      </div>
    </Popover>
  );
}
