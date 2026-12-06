/** The menu book's looks (?theme=), each with photos or as a text list (?photos=off). */
export type MenuBookTheme = "classic" | "modern" | "elegant" | "dark";

export const MENU_BOOK_THEMES: { value: MenuBookTheme; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "modern", label: "Modern" },
  { value: "elegant", label: "Elegant" },
  { value: "dark", label: "Dark" },
];
