import type { ReactNode } from 'react';

export interface AvatarGroupProps {
  /** The avatars, in order; each one is drawn over the one before it. */
  children: ReactNode;
  /** Accessible name for the group, e.g. "6 agents". */
  label?: string;
  className?: string;
}

/**
 * React port of Pixel 3's `MpAvatarGroup`: avatars in a row, each overlapping the
 * one before by its default `spacing` (-2, i.e. 8px) and ringed by the surface so
 * the overlap reads. Pixel's `max` and its "+N" counter are left out on purpose:
 * every avatar shows (the connector pages' Agents, owner decision 2026-10-27).
 */
export function AvatarGroup({ children, label, className }: AvatarGroupProps) {
  return (
    <span
      className={['pxl-avatar-group', className].filter(Boolean).join(' ')}
      role={label ? 'group' : undefined}
      aria-label={label}
    >
      {children}
    </span>
  );
}
