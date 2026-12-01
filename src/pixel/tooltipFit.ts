import type { TooltipPlacement } from './Tooltip';

/** The gap between a trigger and its tooltip (as in Tooltip). */
const GAP = 8;
/** The least room a tooltip keeps from the window's edge once it is shifted in. */
const EDGE = 8;

const OPPOSITE: Record<TooltipPlacement, TooltipPlacement> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

/**
 * Where a `w`×`h` tooltip goes beside `r` (EVO-395): on `placement`, flipped to the other side
 * when it would leave the window there and fits on that side, then shifted along the trigger so it
 * stays `EDGE` inside the window (the Floating UI flip + shift pattern). Never cut off at an edge.
 */
export function fitTooltip(
  r: { top: number; left: number; right: number; bottom: number; width: number; height: number },
  w: number,
  h: number,
  placement: TooltipPlacement,
  vw: number,
  vh: number,
): { top: number; left: number; placement: TooltipPlacement } {
  const room: Record<TooltipPlacement, number> = {
    top: r.top - GAP - EDGE,
    bottom: vh - r.bottom - GAP - EDGE,
    left: r.left - GAP - EDGE,
    right: vw - r.right - GAP - EDGE,
  };
  const need = (p: TooltipPlacement) => (p === 'top' || p === 'bottom' ? h : w);
  let side = placement;
  if (room[side] < need(side) && room[OPPOSITE[side]] >= need(OPPOSITE[side]))
    side = OPPOSITE[side];
  const clamp = (v: number, size: number, max: number) =>
    Math.min(Math.max(v, EDGE), Math.max(EDGE, max - EDGE - size));
  if (side === 'top' || side === 'bottom') {
    return {
      placement: side,
      top: side === 'top' ? r.top - GAP - h : r.bottom + GAP,
      left: clamp(r.left + r.width / 2 - w / 2, w, vw),
    };
  }
  return {
    placement: side,
    top: clamp(r.top + r.height / 2 - h / 2, h, vh),
    left: side === 'left' ? r.left - GAP - w : r.right + GAP,
  };
}
