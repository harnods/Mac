"use client";

import { DetailJumpTo, type JumpItem } from "@/pixel";

export type CrewOption = { id: string; name: string; status: "active" | "inactive" | "resigned" };

const STATUS_LABEL: Record<CrewOption["status"], string> = {
  active: "Active",
  inactive: "Inactive",
  resigned: "Resigned",
};

/**
 * Jump to another crew: the chevron beside the crew's name (DetailJumpTo).
 * With no search it lists active crew; a search spans inactive and resigned
 * crew too, captioned with their status.
 */
export function CrewSwitcher({ currentId, crew }: { currentId: string; crew: CrewOption[] }) {
  const all: JumpItem[] = crew
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({
      id: c.id,
      primary: c.name,
      secondary: c.status === "active" ? undefined : STATUS_LABEL[c.status],
      href: `/hr/crew/${c.id}`,
    }));
  return (
    <DetailJumpTo
      currentId={currentId}
      items={all.filter((i) => !i.secondary)}
      searchItems={all}
      label="Switch crew"
      emptyText="No crew found"
    />
  );
}
