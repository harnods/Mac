import { ChevronsUpDown as LucideChevronsUpDown } from 'lucide-react';
import { lucideAtPixelSize } from '../pixelGlyph';

// Pixel's ChevronsUpDown is the filled sort glyph; this is the outlined expand/collapse
// pair (no Pixel icon yet: Lucide at Pixel's sizes).
export const ChevronsUpDownLine = /* @__PURE__ */ lucideAtPixelSize(
  'ChevronsUpDownLine',
  LucideChevronsUpDown,
);
