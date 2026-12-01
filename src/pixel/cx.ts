/**
 * Join truthy class-name parts into a single `className` string.
 *
 * A tiny local stand-in for `@mekari/pixel3-styled-system`'s `cx`, so every
 * Pixel component styles the same way as the rest of the library - plain
 * `className` strings resolved against `pixel-library.css` - with no dependency
 * on the Panda styled-system runtime.
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
