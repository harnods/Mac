/** The menu book's looks; a tenant has one (business_settings.menu_book_theme), shown with photos or as text only (?photos=off). */
export type MenuBookTheme = "classic" | "modern" | "elegant" | "dark" | "story";

export const MENU_BOOK_THEMES: { value: MenuBookTheme; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "modern", label: "Modern" },
  { value: "elegant", label: "Elegant" },
  { value: "dark", label: "Dark" },
  { value: "story", label: "Story" },
];

export type MenuBookOptions = { full: boolean; theme: MenuBookTheme; photos: boolean };

/** The book's options: the tenant's theme, and from the URL ?size=full and ?photos=off (the text-only variant). */
export function menuBookOptions(sp: { size?: string; photos?: string }, theme: MenuBookTheme): MenuBookOptions {
  return { full: sp.size === "full", theme, photos: sp.photos !== "off" };
}

/** A menu book URL with these options (defaults left out). */
export function menuBookUrl(path: string, o: MenuBookOptions, extra?: Record<string, string>): string {
  const q = new URLSearchParams();
  if (o.full) q.set("size", "full");
  if (!o.photos) q.set("photos", "off");
  for (const [k, v] of Object.entries(extra ?? {})) q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
