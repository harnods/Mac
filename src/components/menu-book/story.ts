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

/**
 * A product's line in the book: whether its description shows under the name,
 * and the book's own wording for it (none: the product's description). The
 * product itself is never changed from here.
 */
export type StoryItem = { desc?: boolean; text?: string };

/** The book's Google fonts by name ("" = the default: Georgia titles, the app's body font). */
export type StoryFonts = { heading: string; body: string };

export type StoryConfig = {
  cover: StoryCover;
  fonts: StoryFonts;
  pages: StoryPage[];
  /** A category's title on the page and the note under it, by group key. */
  groups: Record<string, { title?: string; note?: string }>;
  /** Each product's line, by product id. */
  items: Record<string, StoryItem>;
  /** The footer after the month: "Eat · Drink · Play". */
  footer: string;
};

/** What the story needs from the menu: its sections and groups, with the products' photos. */
export type StoryBookInput = {
  book: {
    section: string;
    groups: {
      title: string;
      products: { name: string; image_url: string | null }[];
    }[];
  }[];
  brand: { name: string; address?: string | null };
};

/** The closing page's id: the book always ends with it (it can be hidden, not deleted). */
export const CLOSING_PAGE_ID = "closing";

/** The default closing page: a photo, a word about gatherings, a closing line with the cafe's name and address. */
function closingPage(menu: StoryBookInput, photo: string | null): StoryPage {
  const name = menu.brand.name;
  return {
    id: CLOSING_PAGE_ID,
    kicker: "Visit us",
    title: "More than a place to eat",
    intro: "",
    groups: [],
    photos: [{ url: photo, caption: "" }],
    asides: [
      {
        title: "Make it yours",
        text: "Host a celebration or a gathering with us.",
      },
      {
        title: "Let's plan your event.",
        text: "Ask our team about private bookings, food and beverage packages, and availability.",
      },
    ],
    quote: "There is always a reason to come together.",
    quoteNote: [name, menu.brand.address?.trim()].filter(Boolean).join("\n"),
    hidden: false,
  };
}

/**
 * The Google fonts to pick from, each with the styles the book uses: titles
 * in 400 (and its italic for the closing line, where the font has one), the
 * body in 400 and a semibold or bold for the item names.
 */
export const STORY_HEADING_FONTS: {
  name: string;
  spec: string;
  fallback: string;
}[] = [
  { name: "Lora", spec: "ital@0;1", fallback: "serif" },
  { name: "Playfair Display", spec: "ital@0;1", fallback: "serif" },
  {
    name: "Cormorant Garamond",
    spec: "ital,wght@0,500;1,500",
    fallback: "serif",
  },
  { name: "EB Garamond", spec: "ital@0;1", fallback: "serif" },
  { name: "Libre Baskerville", spec: "ital@0;1", fallback: "serif" },
  { name: "DM Serif Display", spec: "ital@0;1", fallback: "serif" },
  { name: "Fraunces", spec: "ital@0;1", fallback: "serif" },
  { name: "Merriweather", spec: "ital@0;1", fallback: "serif" },
  { name: "Noto Serif JP", spec: "wght@400", fallback: "serif" },
  { name: "Shippori Mincho", spec: "wght@400", fallback: "serif" },
  { name: "Zen Old Mincho", spec: "wght@400", fallback: "serif" },
  { name: "Josefin Sans", spec: "ital@0;1", fallback: "sans-serif" },
  { name: "Montserrat", spec: "ital@0;1", fallback: "sans-serif" },
  { name: "Comfortaa", spec: "wght@400", fallback: "sans-serif" },
];

export const STORY_BODY_FONTS: {
  name: string;
  spec: string;
  fallback: string;
}[] = [
  { name: "Lato", spec: "wght@400;700", fallback: "sans-serif" },
  { name: "Inter", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "DM Sans", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Nunito Sans", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Source Sans 3", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Work Sans", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Karla", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Mulish", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Montserrat", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Josefin Sans", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Noto Sans JP", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Zen Kaku Gothic New", spec: "wght@400;700", fallback: "sans-serif" },
  { name: "Comfortaa", spec: "wght@400;600;700", fallback: "sans-serif" },
  { name: "Lora", spec: "wght@400;600;700", fallback: "serif" },
];

/** The Google Fonts stylesheet for the book's fonts, or null when both are the default. */
export function storyFontsHref(f: StoryFonts): string | null {
  const body = STORY_BODY_FONTS.find((x) => x.name === f.body);
  // One font for both: asked once (Google refuses a family twice), with the body's weights.
  const heading = f.heading === f.body ? undefined : STORY_HEADING_FONTS.find((x) => x.name === f.heading);
  const families = [heading, body].filter((x): x is NonNullable<typeof x> => !!x).map((x) => `family=${x.name.replace(/ /g, "+")}:${x.spec}`);
  return families.length ? `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap` : null;
}

/** The CSS font stacks for the book: --serif (titles) and --sans (body), or undefined for the default. */
export function storyFontVars(f: StoryFonts): {
  serif?: string;
  sans?: string;
} {
  const h = STORY_HEADING_FONTS.find((x) => x.name === f.heading);
  const b = STORY_BODY_FONTS.find((x) => x.name === f.body);
  return {
    serif: h ? `"${h.name}", ${h.fallback}` : undefined,
    sans: b ? `"${b.name}", ${b.fallback}` : undefined,
  };
}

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
      ? p.photos.slice(0, MAX_PHOTOS).map((ph) => ({
          url: url((ph as StoryPhoto)?.url),
          caption: str((ph as StoryPhoto)?.caption, 200),
        }))
      : [],
    asides: Array.isArray(p.asides)
      ? p.asides.slice(0, 6).map((a) => ({
          title: str((a as StoryAside)?.title, 200),
          text: str((a as StoryAside)?.text),
        }))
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
      groups[k.slice(0, 200)] = {
        title: str(o.title, 200) || undefined,
        note: str(o.note, 600) || undefined,
      };
    }
  }
  const items: StoryConfig["items"] = {};
  if (s.items && typeof s.items === "object") {
    for (const [k, it] of Object.entries(s.items as Record<string, unknown>).slice(0, 2000)) {
      if (!it || typeof it !== "object" || !/^[0-9a-f-]{36}$/i.test(k)) continue;
      const o = it as Record<string, unknown>;
      const text = str(o.text, 600) || undefined;
      if (o.desc === true || text) items[k] = { desc: o.desc === true || undefined, text };
    }
  }
  const f = (s.fonts ?? {}) as Record<string, unknown>;
  return {
    fonts: {
      heading: STORY_HEADING_FONTS.some((x) => x.name === f.heading) ? (f.heading as string) : "",
      body: STORY_BODY_FONTS.some((x) => x.name === f.body) ? (f.body as string) : "",
    },
    cover: {
      image: url(c.image),
      title: str(c.title, 200),
      tagline: str(c.tagline, 200),
      heading: str(c.heading, 200),
      text: str(c.text),
    },
    pages: Array.isArray(s.pages)
      ? s.pages
          .slice(0, 60)
          .map(cleanPage)
          .filter((p): p is StoryPage => !!p)
      : [],
    groups,
    items,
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
  // New categories go before the closing page; the book always ends with one.
  const firstPhoto = all.flatMap(({ g }) => g.products).find((p) => p.image_url)?.image_url ?? null;
  let closing = pages.find((p) => p.id === CLOSING_PAGE_ID);
  if (closing) pages.splice(pages.indexOf(closing), 1);
  else closing = closingPage(menu, s?.cover?.image ?? firstPhoto);
  for (const { section, g, key } of all) if (!placed.has(key)) pages.push(defaultPage(section, g));
  pages.push(closing);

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
  return {
    cover,
    fonts: s?.fonts ?? { heading: "", body: "" },
    pages,
    groups: s?.groups ?? {},
    items: s?.items ?? {},
    footer: s ? s.footer ?? "" : "Eat · Drink · Play",
  };
}
