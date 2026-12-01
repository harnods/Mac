import { pixelGlyph } from '../pixelGlyph';

// The same Pixel glyph as MicOff, as its own module for the lazy calls chunk: sharing MicOff
// would split it out of the voice-mode chunk and lengthen the entry chunk's preload lists.
export const MicMuted = /* @__PURE__ */ pixelGlyph('MicMuted', 'mic-mute-outline');
