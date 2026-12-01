'use client';

import { useState } from 'react';
import { SidebarNavLevel1, type SidebarNavItem } from './SidebarNavLevel1';
import { SidebarNavLevel2, type SidebarNavPanelItem } from './SidebarNavLevel2';

export interface SidebarLevel2 {
  title: string;
  items: SidebarNavPanelItem[];
  activeId?: string;
  onSelect?: (id: string) => void;
}

export interface SidebarProps {
  /** Level-1 grouped nav items. */
  groups: SidebarNavItem[][];
  activeId?: string;
  onSelect?: (id: string) => void;
  /** When provided, a level-2 submenu is shown. In this mode level-1 is FORCED
   *  to the rail (cannot expand) and the top toggle hides/shows the panel. */
  level2?: SidebarLevel2;
  /** Initial collapse state of level-1 (only when there is no level-2). */
  defaultCollapsed?: boolean;
}

/**
 * Pattern: **Sidebar** — the primary navigation with three variants:
 *   1. Level-1 expanded (216px labelled).
 *   2. Level-1 collapsed (52px rail).
 *   3. Level-1 rail + level-2 submenu panel. When a level-2 exists, level-1
 *      stays a rail (can't expand) and the top toggle hides/shows the panel.
 *
 * Composes `SidebarNavLevel1` + `SidebarNavLevel2`; manages its own toggle
 * state so the three variants are all reachable from one component.
 */
export function Sidebar({
  groups,
  activeId,
  onSelect,
  level2,
  defaultCollapsed = false,
}: SidebarProps) {
  const hasLevel2 = !!level2;
  // No level-2: toggle expands/collapses L1. With level-2: L1 is always a rail
  // and the toggle hides/shows the L2 panel instead.
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [panelOpen, setPanelOpen] = useState(true);

  const railMode = hasLevel2 ? true : collapsed;
  const handleToggle = () => (hasLevel2 ? setPanelOpen((o) => !o) : setCollapsed((c) => !c));

  return (
    <>
      <SidebarNavLevel1
        groups={groups}
        activeId={activeId}
        collapsed={railMode}
        showToggle
        onToggle={handleToggle}
        onSelect={onSelect}
      />
      {hasLevel2 && panelOpen ? (
        <SidebarNavLevel2
          title={level2.title}
          items={level2.items}
          activeId={level2.activeId}
          onSelect={level2.onSelect}
        />
      ) : null}
    </>
  );
}
