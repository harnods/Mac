/** The menu book's looks (?theme=), each with photos or as a text list (?photos=off). */
export type MenuBookTheme = "classic" | "modern" | "elegant" | "dark";

export const MENU_BOOK_THEMES: { value: MenuBookTheme; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "modern", label: "Modern" },
  { value: "elegant", label: "Elegant" },
  { value: "dark", label: "Dark" },
];

export type MenuBookOptions = { full: boolean; theme: MenuBookTheme; photos: boolean };

/** The book's options from the URL: ?size=full, ?theme=, ?photos=off. */
export function menuBookOptions(sp: { size?: string; theme?: string; photos?: string }): MenuBookOptions {
  return {
    full: sp.size === "full",
    theme: MENU_BOOK_THEMES.some((t) => t.value === sp.theme) ? (sp.theme as MenuBookTheme) : "classic",
    photos: sp.photos !== "off",
  };
}

/** A menu book URL with these options (defaults left out). */
export function menuBookUrl(path: string, o: MenuBookOptions, extra?: Record<string, string>): string {
  const q = new URLSearchParams();
  if (o.full) q.set("size", "full");
  if (o.theme !== "classic") q.set("theme", o.theme);
  if (!o.photos) q.set("photos", "off");
  for (const [k, v] of Object.entries(extra ?? {})) q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
