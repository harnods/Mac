import { Lock as LucideLock } from 'lucide-react';
import { lucideAtPixelSize } from '../pixelGlyph';

// Lucide's `lock` at Pixel's sizes: the private-channel mark in Mekari Chat (EVO-392).
// Pixel's own `Lock` (security-outline) stays for settings and permissions.
export const Padlock = /* @__PURE__ */ lucideAtPixelSize('Padlock', LucideLock);
