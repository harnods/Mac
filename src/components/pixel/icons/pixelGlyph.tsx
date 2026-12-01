import { forwardRef, type ComponentType } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../../../data/pixelIconBase';

/**
 * Pixel's two icon sizes (`MpIcon size`): sm 20px, md 24px. A smaller request
 * rounds up to sm and one up to 24 to md; only a deliberately large glyph
 * (an empty-state mark, 32px and up) keeps its own size.
 */
export function pixelIconSize(size: LucideProps['size']): number | string {
  const n = Number(size ?? 24);
  if (!Number.isFinite(n)) return size ?? 24;
  if (n <= 20) return 20;
  if (n <= 24) return 24;
  return n;
}

function kebab(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

/**
 * A Pixel design-system icon under the name the code already imports
 * (`X` draws Pixel's `close`). It renders an `<svg>` like the Lucide glyph it
 * replaces, with the same class names, so existing `svg` and `.lucide-*`
 * styles keep matching, and paints in currentColor through the vendored
 * symbol in `public/pixel-icons/` (rule/icon-pixel-library).
 */
export function pixelGlyph(name: string, file: string): LucideIcon {
  // Versioned: a changed icon file must be a new URL to caches (EVO-368).
  const href = `${PIXEL_ICON_BASE}/${file}.svg?v=${PIXEL_ICON_VERSION}#i`;
  const Glyph = forwardRef<SVGSVGElement, LucideProps>(function PixelGlyph(
    { size, color, className, style, children, ...props },
    ref,
  ) {
    // Stroke props belong to Lucide; Pixel draws its own 1.5 line.
    const rest: Omit<LucideProps, 'strokeWidth' | 'absoluteStrokeWidth'> = { ...props };
    delete (rest as LucideProps).strokeWidth;
    delete (rest as LucideProps).absoluteStrokeWidth;
    const px = pixelIconSize(size);
    const labelled = Boolean(rest['aria-label'] || rest['aria-labelledby']);
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={px}
        height={px}
        // Outline paths carry only a stroke; without this they would fill black.
        fill="none"
        aria-hidden={labelled ? undefined : true}
        {...rest}
        className={['lucide', `lucide-${kebab(name)}`, 'pxl-svg-icon', className]
          .filter(Boolean)
          .join(' ')}
        style={color ? { color, ...style } : style}
      >
        {children}
        <use href={href} width="100%" height="100%" />
      </svg>
    );
  });
  Glyph.displayName = name;
  return Glyph as LucideIcon;
}

/**
 * A Lucide glyph with no Pixel icon yet: kept, but at Pixel's sizes (and its
 * 1.5 stroke, set once by `svg.lucide` in pixel-library.css).
 */
export function lucideAtPixelSize(name: string, Icon: ComponentType<LucideProps>): LucideIcon {
  const Glyph = forwardRef<SVGSVGElement, LucideProps>(function LucideAtPixelSize(
    { size, ...rest },
    ref,
  ) {
    return <Icon ref={ref} size={pixelIconSize(size)} {...rest} />;
  });
  Glyph.displayName = name;
  return Glyph as LucideIcon;
}
