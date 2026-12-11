/*
 * The "Story" menu book: an editorial A4 book, customised on a canvas. Its
 * layout and words live in business_settings.menu_book_story (StoryConfig);
 * the items and prices always come from the products. This file is shared by
 * the server (print, public PDF) and the editor, so it holds no React.
 */

/** A photo on a page or the cover: any image URL (a product's, or one uploaded for the book), with a caption. */
export type StoryPhoto = { url: string | null; caption: string };

/** A heading and a few lines beside a page's single photo ("Make it yours", "Gohan"). */
export type StoryAside = { title: string; text: string };

export type StoryPage = {
  id: string;
  /** The top-right label: "Eat / Snacks & sides". */
  kicker: string;
  title: string;
  intro: string;
  /** The categories on this page, by group key (see groupKey); a category is on one page only. */
  groups: string[];
  /** 0 to 3 photos: 1 sits beside the asides, 2 or 3 in a row. */
  photos: StoryPhoto[];
  asides: StoryAside[];
  /** The closing line at the foot of the page, and a small note under it (an address). */
  quote: string;
  quoteNote: string;
  hidden: boolean;
};

export type StoryCover = {
  image: string | null;
  title: string;
  tagline: string;
  heading: string;
  text: string;
};

export type StoryConfig = {
  cover: StoryCover;
  pages: StoryPage[];
  /** A category's title on the page and the note under it, by group key. */
  groups: Record<string, { title?: string; note?: string }>;
  /** The footer after the month: "Eat · Drink · Play". */
  footer: string;
};

/** What the story needs from the menu: its sections and groups, with the products' photos. */
export type StoryBookInput = {
  book: { section: string; groups: { title: string; products: { name: string; image_url: string | null }[] }[] }[];
  brand: { name: string };
};

/** A category's key: its section and title ("Sets" can be in Food and in Drinks). */
export function groupKey(section: string, title: string) {
  return `${section}:${title}`;
}

export const MAX_PHOTOS = 3;

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
const url = (v: unknown) => (typeof v === "string" && /^(https?:\/\/|\/)/.test(v) ? v.slice(0, 1000) : null);

/** A fresh page id (stable enough for a key; saved with the page). */
export function newPageId() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** The default page for one category: its name as the title, up to three of its products' photos. */
function defaultPage(section: string, g: StoryBookInput["book"][number]["groups"][number]): StoryPage {
  const withPhoto = g.products.filter((p) => p.image_url).slice(0, MAX_PHOTOS);
  return {
    id: `g-${groupKey(section, g.title)}`,
    kicker: `${section} / ${g.title}`,
    title: g.title,
    intro: "",
    groups: [groupKey(section, g.title)],
    photos: withPhoto.map((p) => ({ url: p.image_url, caption: p.name })),
    asides: [],
    quote: "",
    quoteNote: "",
    hidden: false,
  };
}

/** A blank page an admin adds (a story or events page): one photo with a heading beside it. */
export function blankPage(): StoryPage {
  return {
    id: newPageId(),
    kicker: "Our story",
    title: "More than a place to eat",
    intro: "",
    groups: [],
    photos: [{ url: null, caption: "" }],
    asides: [{ title: "Make it yours", text: "" }],
    quote: "",
    quoteNote: "",
    hidden: false,
  };
}

function cleanPage(v: unknown): StoryPage | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  const id = str(p.id, 80);
  if (!id) return null;
  return {
    id,
    kicker: str(p.kicker, 200),
    title: str(p.title, 200),
    intro: str(p.intro),
    groups: Array.isArray(p.groups) ? p.groups.filter((g): g is string => typeof g === "string").slice(0, 40) : [],
    photos: Array.isArray(p.photos)
      ? p.photos.slice(0, MAX_PHOTOS).map((ph) => ({ url: url((ph as StoryPhoto)?.url), caption: str((ph as StoryPhoto)?.caption, 200) }))
      : [],
    asides: Array.isArray(p.asides)
      ? p.asides.slice(0, 6).map((a) => ({ title: str((a as StoryAside)?.title, 200), text: str((a as StoryAside)?.text) }))
      : [],
    quote: str(p.quote, 400),
    quoteNote: str(p.quoteNote, 400),
    hidden: p.hidden === true,
  };
}

/** A saved config, checked field by field (anything odd is dropped): what the server stores. */
export function cleanStory(v: unknown): Partial<StoryConfig> | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>;
  const c = (s.cover ?? {}) as Record<string, unknown>;
  const groups: StoryConfig["groups"] = {};
  if (s.groups && typeof s.groups === "object") {
    for (const [k, g] of Object.entries(s.groups as Record<string, unknown>).slice(0, 200)) {
      if (!g || typeof g !== "object") continue;
      const o = g as Record<string, unknown>;
      groups[k.slice(0, 200)] = { title: str(o.title, 200) || undefined, note: str(o.note, 600) || undefined };
    }
  }
  return {
    cover: { image: url(c.image), title: str(c.title, 200), tagline: str(c.tagline, 200), heading: str(c.heading, 200), text: str(c.text) },
    pages: Array.isArray(s.pages) ? s.pages.slice(0, 60).map(cleanPage).filter((p): p is StoryPage => !!p) : [],
    groups,
    footer: str(s.footer, 200),
  };
}

/**
 * The book to show: the saved config, with every category of the menu on a
 * page. A saved page keeps only the categories that still exist; a category
 * on no page (new, or taken off one) gets its own page at the end. Nothing
 * saved yet: one page per category, the cover with the first photo.
 */
export function resolveStory(saved: unknown, menu: StoryBookInput): StoryConfig {
  const s = cleanStory(saved);
  const all = menu.book.flatMap(({ section, groups }) => groups.map((g) => ({ section, g, key: groupKey(section, g.title) })));
  const exists = new Set(all.map((x) => x.key));

  const pages: StoryPage[] = [];
  const placed = new Set<string>();
  for (const p of s?.pages ?? []) {
    const groups = p.groups.filter((k) => exists.has(k) && !placed.has(k));
    groups.forEach((k) => placed.add(k));
    pages.push({ ...p, groups });
  }
  for (const { section, g, key } of all) if (!placed.has(key)) pages.push(defaultPage(section, g));

  const firstPhoto = all.flatMap(({ g }) => g.products).find((p) => p.image_url)?.image_url ?? null;
  const name = menu.brand.name;
  const cover: StoryCover = s?.cover
    ? { ...s.cover }
    : {
        image: firstPhoto,
        title: name ? `The ${name} menu` : "Our menu",
        tagline: "Good food. Warm moments.",
        heading: name ? `The story of ${name}` : "Our story",
        text: "",
      };
  return { cover, pages, groups: s?.groups ?? {}, footer: s ? (s.footer ?? "") : "Eat · Drink · Play" };
}
