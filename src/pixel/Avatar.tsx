import { type ReactNode } from 'react';

export type AvatarVariant = 'circle' | 'square';
export type AvatarColor =
  | 'gray'
  | 'sky'
  | 'teal'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'stone'
  | 'lime'
  | 'pink';
export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  src?: string;
  alt?: string;
  fallback?: string;
  icon?: ReactNode;
  variant?: AvatarVariant;
  color?: AvatarColor;
  size?: AvatarSize;
  className?: string;
}

/**
 * React port of Pixel 3's `MpAvatar`
 * (`@mekari/pixel3-theme/src/recipes/avatar.ts`, `_nextTheme` branch).
 * Priority when no `src`: `icon` first, else the first 1-2 characters of
 * `fallback`, uppercased (real component's initials behavior).
 *
 * `rule/avatar-lg-xl-circle` (Pixel design rules):
 * Pixel avatars are always `circle` (never `square`) and default `lg` —
 * `xl` is the only other size actually used (large profile headers);
 * `sm`/`md` aren't used in the Pixel design system at all, though the raw Pixel recipe
 * supports them and they're kept here for completeness.
 *
 * Colour: without `color`, the avatar takes one of the pastel hues, chosen
 * from `fallback`/`alt` so a person keeps the same colour everywhere; the
 * initials are the dark shade of that hue. `color="gray"` keeps the neutral look.
 */
const HUES: AvatarColor[] = ['sky', 'teal', 'violet', 'amber', 'rose', 'stone', 'lime', 'pink'];

/** A stable pick from the pastel hues for a name: random-looking, the same on every render. */
function hueFor(key: string): AvatarColor {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return HUES[Math.abs(h) % HUES.length];
}

export function Avatar({
  src,
  alt,
  fallback,
  icon,
  variant = 'circle',
  color: colorProp,
  size = 'lg',
  className,
}: AvatarProps) {
  // No colour given: a pastel picked from the name (owner, 2026-12-02), never grey.
  const color = colorProp ?? hueFor(fallback ?? alt ?? '');
  const classes = [
    'pxl-avatar',
    `pxl-avatar--${variant}`,
    `pxl-avatar--${color}`,
    `pxl-avatar--${size}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes}>
      {src ? (
        <img className="pxl-avatar__image" src={src} alt={alt ?? ''} />
      ) : icon ? (
        <span className="pxl-avatar__icon">{icon}</span>
      ) : (
        <span className="pxl-avatar__fallback">{fallback?.slice(0, 2).toUpperCase()}</span>
      )}
    </span>
  );
}
