/** Stations master data (Settings > Stations): where assets sit and which
 *  station makes a product or recipe (order pipeline, docket, role scope).
 *  Products and recipes store the station's `code`. */
export type Station = { id: string; name: string; code: string };

/** The default station for products without one (orders route here). */
export const DEFAULT_STATION = "bar";

/** A station code's name, falling back to the code itself. */
export function stationName(code: string | null | undefined, stations: Pick<Station, "code" | "name">[]): string | null {
  if (!code) return null;
  return stations.find((s) => s.code === code)?.name ?? code.charAt(0).toUpperCase() + code.slice(1);
}
