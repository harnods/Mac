import { createLucideIcon } from 'lucide-react';
import { lucideAtPixelSize } from '../pixelGlyph';

// Lucide's sticky-note-check (lucide-static 1.76; our lucide-react 0.577 predates it), at Pixel's
// sizes until Pixel has one: a Mekari Qontak ticket's mark.
const LucideStickyNoteCheck = createLucideIcon('sticky-note-check', [
  ['path', { d: 'm15 19 2 2 4-4', key: 'check' }],
  ['path', { d: 'M15 3v5a1 1 0 0 0 1 1h5', key: 'fold' }],
  [
    'path',
    {
      d: 'M21 13V9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6.5',
      key: 'note',
    },
  ],
]);

export const StickyNoteCheck = /* @__PURE__ */ lucideAtPixelSize(
  'StickyNoteCheck',
  LucideStickyNoteCheck,
);
