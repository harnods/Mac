/*
 * Routes already rebuilt on Pixel. Their pages render their own <PixelPage>
 * (page title bar + stage). Every other route still uses the old page markup,
 * so the shell wraps it in a stage for them. Delete this file once every page
 * has moved.
 */
const MIGRATED: RegExp[] = [/^\/inventory\/(ingredients|supplies|products)$/];

export function isMigratedRoute(pathname: string): boolean {
  return MIGRATED.some((re) => re.test(pathname));
}
