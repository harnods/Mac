/*
 * Routes rebuilt on Pixel, with the title the shell's PageTitle shows for
 * them. Every other route still renders its own old-style heading inside the
 * stage, so the shell gives it no title bar. Delete this once every page has
 * moved.
 */
const MIGRATED: { match: RegExp; title: string }[] = [
  { match: /^\/inventory\/ingredients$/, title: "Ingredients" },
  { match: /^\/inventory\/supplies$/, title: "Assets" },
  { match: /^\/inventory\/products$/, title: "Products" },
];

export function migratedTitle(pathname: string): string | null {
  return MIGRATED.find((r) => r.match.test(pathname))?.title ?? null;
}
