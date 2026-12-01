/*
 * Routes rebuilt on Pixel. They render the Page pattern (title bar + stage)
 * themselves, so the shell passes them through `BaseLayout bare`. Every other
 * route still has its old heading inside the content, so the shell wraps it in
 * a stage. Delete this once every page has moved.
 */
const MIGRATED: RegExp[] = [
  /^\/inventory\/(ingredients|supplies|products)(\/.*)?$/,
];

export function isMigratedRoute(pathname: string): boolean {
  return MIGRATED.some((re) => re.test(pathname));
}
