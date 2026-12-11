/*
 * The Story menu book as blocks: an A4 book whose pages hold blocks in a flow
 * (top to bottom, in rows of columns), that admins lay out on a canvas. Saved
 * in business_settings.menu_book_story with version 2; a version 1 config
 * (the fixed Story layout) is converted on read. The products' names and
 * prices always come from the menu; the book keeps the layout, its own words
 * and per-product choices (show the description, hide from the book). Shared
 * by the server (print, public PDF) and the editor, so no React here.
 */
import {
  CLOSING_PAGE_ID,
  cleanStory,
  groupKey,
  resolveStory,
  STORY_BODY_FONTS,
  STORY_HEADING_FONTS,
  type StoryBookInput,
  type StoryConfig,
  type StoryFonts,
  type StoryPage,
} from "./story";

export { groupKey, STORY_BODY_FONTS, STORY_HEADING_FONTS };

// ─── Model ────────────────────────────────────────────────────────────────────

export type Align = "left" | "center" | "right";
/** A color: one of the book's (ink, muted, accent, paper) or a hex. */
export type Tone = "ink" | "muted" | "accent" | "paper" | `#${string}`;

/** Spacing every block has: room above and below, in px. */
export type Spacing = { above: number; below: number };

export type TextBlock = {
  id: string;
  type: "text";
  text: string;
  font: "heading" | "body";
  size: number;
  weight: 400 | 600 | 700;
  italic: boolean;
  upper: boolean;
  tone: Tone;
  align: Align;
} & Spacing;

export const IMAGE_RATIOS = ["16:7", "16:9", "4:3", "6:5", "1:1", "4:5", "3:4", "4:7"] as const;
export type ImageRatio = (typeof IMAGE_RATIOS)[number];

export type ImageBlock = {
  id: string;
  type: "image";
  url: string | null;
  caption: string;
  showCaption: boolean;
  ratio: ImageRatio;
  /** Width in % of the space it sits in. */
  width: number;
  align: Align;
} & Spacing;

export type LogoBlock = { id: string; type: "logo"; width: number; align: Align } & Spacing;

export type MenuBlock = {
  id: string;
  type: "menu";
  /** The categories it lists, by group key; a category is in one menu block only. */
  groups: string[];
  columns: 1 | 2;
  showTitles: boolean;
  showNotes: boolean;
  showPrices: boolean;
  showVariants: boolean;
  showAddons: boolean;
  itemSize: number;
} & Spacing;

export type ProductBlock = {
  id: string;
  type: "product";
  productId: string | null;
  showPhoto: boolean;
  ratio: ImageRatio;
  showDescription: boolean;
  showPrice: boolean;
  align: Align;
} & Spacing;

export type DividerBlock = { id: string; type: "divider"; tone: Tone } & Spacing;

/** Empty room: a height, or `fill` to push what follows to the foot of the page. */
export type SpacerBlock = { id: string; type: "spacer"; height: number; fill: boolean };

export const COLUMN_LAYOUTS = ["1:1", "2:1", "1:2", "3:2", "2:3", "1:1:1"] as const;
export type ColumnLayout = (typeof COLUMN_LAYOUTS)[number];

export type ColumnsBlock = {
  id: string;
  type: "columns";
  layout: ColumnLayout;
  gap: number;
  valign: "top" | "center" | "bottom";
  cols: Block[][];
} & Spacing;

export type Block = TextBlock | ImageBlock | LogoBlock | MenuBlock | ProductBlock | DividerBlock | SpacerBlock | ColumnsBlock;
export type BlockType = Block["type"];

export type BookPage = {
  id: string;
  /** The page's name in the page list, and the label at its top right. */
  kicker: string;
  showHeader: boolean;
  showFooter: boolean;
  hidden: boolean;
  blocks: Block[];
};

export type BookTheme = {
  fonts: StoryFonts;
  paper: string;
  ink: string;
  accent: string;
};

/** A product's line in the book (never changes the product itself). */
export type BookItem = { desc?: boolean; text?: string; hidden?: boolean };

export type Book = {
  version: 2;
  theme: BookTheme;
  /** The footer after the month: "Eat · Drink · Play". */
  footer: string;
  pages: BookPage[];
  /** A category's title and the note under it, by group key. */
  groups: Record<string, { title?: string; note?: string }>;
  items: Record<string, BookItem>;
};

export const THEME_PRESETS: { name: string; paper: string; ink: string; accent: string }[] = [
  { name: "Cream and olive", paper: "#f7f3ec", ink: "#2b2a26", accent: "#5f6148" },
  { name: "Paper white", paper: "#ffffff", ink: "#1f1f1f", accent: "#1f1f1f" },
  { name: "Matcha", paper: "#f4f6ef", ink: "#26301f", accent: "#3f6b3a" },
  { name: "Terracotta", paper: "#fbf4ee", ink: "#33261f", accent: "#b0583a" },
  { name: "Navy", paper: "#f5f6f8", ink: "#1d2433", accent: "#2c4a7a" },
  { name: "Night", paper: "#1f1e1b", ink: "#f2ede4", accent: "#c9b98f" },
];

export const DEFAULT_THEME: BookTheme = { fonts: { heading: "", body: "" }, ...THEME_PRESETS[0] };

/** Tokens a text can hold, filled in when shown. */
export const TEXT_TOKENS = ["{month}", "{brand}", "{address}"] as const;

// ─── Making blocks ────────────────────────────────────────────────────────────

/** A fresh id (stable enough for a key; saved with the block). */
export function newId(prefix = "b") {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

const space = (above = 0, below = 0): Spacing => ({ above, below });

/** The text styles offered when adding a text, as starting points (all of it can be changed). */
export const TEXT_PRESETS = {
  title: { label: "Title", font: "heading", size: 34, weight: 400, italic: false, upper: false, tone: "ink", text: "Title" },
  heading: { label: "Heading", font: "heading", size: 25, weight: 400, italic: false, upper: false, tone: "accent", text: "Heading" },
  paragraph: { label: "Paragraph", font: "body", size: 12.5, weight: 400, italic: false, upper: false, tone: "muted", text: "Write something here." },
  label: { label: "Label", font: "body", size: 11, weight: 700, italic: false, upper: true, tone: "accent", text: "Label" },
  quote: { label: "Quote", font: "heading", size: 19, weight: 400, italic: true, upper: false, tone: "accent", text: "There is always a reason to come together." },
} as const;
export type TextPreset = keyof typeof TEXT_PRESETS;

export function textBlock(preset: TextPreset, patch: Partial<TextBlock> = {}): TextBlock {
  const p = TEXT_PRESETS[preset];
  return {
    id: newId(),
    type: "text",
    text: p.text,
    font: p.font,
    size: p.size,
    weight: p.weight,
    italic: p.italic,
    upper: p.upper,
    tone: p.tone,
    align: preset === "quote" ? "center" : "left",
    ...space(preset === "title" ? 20 : 8, preset === "paragraph" ? 4 : 8),
    ...patch,
  };
}

/** A new block of a type, with its defaults. */
export function newBlock(type: Exclude<BlockType, "text">): Block {
  const id = newId();
  switch (type) {
    case "image":
      return { id, type, url: null, caption: "", showCaption: true, ratio: "4:3", width: 100, align: "center", ...space(16, 8) };
    case "logo":
      return { id, type, width: 130, align: "center", ...space(0, 24) };
    case "menu":
      return { id, type, groups: [], columns: 2, showTitles: true, showNotes: true, showPrices: true, showVariants: true, showAddons: false, itemSize: 12.5, ...space(10, 0) };
    case "product":
      return { id, type, productId: null, showPhoto: true, ratio: "4:3", showDescription: true, showPrice: true, align: "left", ...space(12, 12) };
    case "divider":
      return { id, type, tone: "muted", ...space(12, 12) };
    case "spacer":
      return { id, type, height: 24, fill: false };
    case "columns":
      return { id, type, layout: "1:1", gap: 24, valign: "top", cols: [[], []], ...space(16, 8) };
  }
}

/** How many columns a layout has. */
export const columnCount = (l: ColumnLayout) => l.split(":").length;

/** A copy with fresh ids all the way down (duplicating). */
export function cloneBlock(b: Block): Block {
  if (b.type === "columns") return { ...b, id: newId(), cols: b.cols.map((c) => c.map(cloneBlock)) };
  return { ...b, id: newId() };
}

// ─── Walking the tree ─────────────────────────────────────────────────────────

/** Where a list of blocks lives: a page, or one column of a columns block. */
export type Slot = { pageId: string; columnsId?: string; col?: number };

export const slotKey = (s: Slot) => (s.columnsId ? `${s.pageId}/${s.columnsId}/${s.col}` : s.pageId);

export function parseSlotKey(k: string): Slot {
  const [pageId, columnsId, col] = k.split("/");
  return columnsId ? { pageId, columnsId, col: Number(col) } : { pageId };
}

/** Every block of a page, columns' blocks too. */
export function allBlocks(blocks: Block[]): Block[] {
  return blocks.flatMap((b) => (b.type === "columns" ? [b, ...b.cols.flatMap(allBlocks)] : [b]));
}

/** A block and where it is: its page, its slot and its index there. */
export function findBlock(book: Book, id: string): { page: BookPage; slot: Slot; index: number; block: Block } | null {
  for (const page of book.pages) {
    const walk = (list: Block[], slot: Slot): ReturnType<typeof findBlock> => {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.id === id) return { page, slot, index: i, block: b };
        if (b.type === "columns")
          for (let c = 0; c < b.cols.length; c++) {
            const r = walk(b.cols[c], { pageId: page.id, columnsId: b.id, col: c });
            if (r) return r;
          }
      }
      return null;
    };
    const r = walk(page.blocks, { pageId: page.id });
    if (r) return r;
  }
  return null;
}

/** The blocks of a slot. */
export function slotBlocks(book: Book, slot: Slot): Block[] {
  const page = book.pages.find((p) => p.id === slot.pageId);
  if (!page) return [];
  if (!slot.columnsId) return page.blocks;
  const cols = allBlocks(page.blocks).find((b) => b.id === slot.columnsId);
  return cols?.type === "columns" ? (cols.cols[slot.col ?? 0] ?? []) : [];
}

/** Change every block list of the book (pages and columns) with `fn`. */
function mapLists(book: Book, fn: (list: Block[], slot: Slot) => Block[]): Book {
  const walk = (list: Block[], slot: Slot): Block[] =>
    fn(list, slot).map((b) => (b.type === "columns" ? { ...b, cols: b.cols.map((c, i) => walk(c, { pageId: slot.pageId, columnsId: b.id, col: i })) } : b));
  return { ...book, pages: book.pages.map((p) => ({ ...p, blocks: walk(p.blocks, { pageId: p.id }) })) };
}

export function updateBlock(book: Book, id: string, patch: Partial<Block> | ((b: Block) => Block)): Book {
  return mapLists(book, (list) => list.map((b) => (b.id === id ? (typeof patch === "function" ? patch(b) : ({ ...b, ...patch } as Block)) : b)));
}

export function removeBlock(book: Book, id: string): Book {
  return mapLists(book, (list) => list.filter((b) => b.id !== id));
}

/** Put a block into a slot at an index (taken out of where it was first). */
export function insertBlock(book: Book, block: Block, slot: Slot, index: number): Book {
  const key = slotKey(slot);
  const without = removeBlock(book, block.id);
  // A columns block can't go inside itself.
  if (slot.columnsId && (slot.columnsId === block.id || (block.type === "columns" && allBlocks([block]).some((b) => b.id === slot.columnsId)))) return book;
  return mapLists(without, (list, s) => {
    if (slotKey(s) !== key) return list;
    const next = [...list];
    next.splice(Math.max(0, Math.min(index, next.length)), 0, block);
    return next;
  });
}

/** The categories placed in the book's menu blocks, and where. */
export function placedGroups(book: Book): Map<string, { pageId: string; blockId: string }> {
  const m = new Map<string, { pageId: string; blockId: string }>();
  for (const p of book.pages) for (const b of allBlocks(p.blocks)) if (b.type === "menu") for (const k of b.groups) if (!m.has(k)) m.set(k, { pageId: p.id, blockId: b.id });
  return m;
}

// ─── Pages ────────────────────────────────────────────────────────────────────

/** A page for categories that are on no page yet: its title and a menu list. */
function menuPage(section: string, title: string, keys: string[]): BookPage {
  const menu = newBlock("menu") as MenuBlock;
  return {
    id: newId("p"),
    kicker: `${section} / ${title}`,
    showHeader: true,
    showFooter: true,
    hidden: false,
    blocks: [textBlock("title", { text: title }), { ...menu, groups: keys, columns: keys.length > 1 ? 2 : 1 }],
  };
}

/** A blank page an admin adds: a title and a paragraph. */
export function blankBookPage(): BookPage {
  return {
    id: newId("p"),
    kicker: "New page",
    showHeader: true,
    showFooter: true,
    hidden: false,
    blocks: [textBlock("title", { text: "New page" }), textBlock("paragraph")],
  };
}

export function clonePage(p: BookPage): BookPage {
  // Its menu blocks are emptied: a category is in one menu block only.
  const strip = (b: Block): Block => (b.type === "menu" ? { ...b, groups: [] } : b.type === "columns" ? { ...b, cols: b.cols.map((c) => c.map(strip)) } : b);
  return { ...p, id: newId("p"), kicker: `${p.kicker} copy`, blocks: p.blocks.map((b) => strip(cloneBlock(b))) };
}

// ─── From the Story layout (version 1) ─────────────────────────────────────────

const RATIO_OF_PHOTOS: Record<number, ImageRatio> = { 1: "6:5", 2: "4:3", 3: "1:1" };

function storyPageBlocks(p: StoryPage): Block[] {
  const out: Block[] = [];
  if (p.title) out.push(textBlock("title", { text: p.title, ...space(22, 10) }));
  if (p.intro) out.push(textBlock("paragraph", { text: p.intro, ...space(0, 0) }));
  const aside = (a: StoryPage["asides"][number]) => [
    ...(a.title ? [textBlock("heading", { text: a.title, size: 23, ...space(0, 10) })] : []),
    ...(a.text ? [textBlock("paragraph", { text: a.text, ...space(0, 22) })] : []),
  ];
  const asides = p.asides.flatMap(aside);
  const photo = (ph: StoryPage["photos"][number], ratio: ImageRatio): ImageBlock => ({
    ...(newBlock("image") as ImageBlock),
    url: ph.url,
    caption: ph.caption,
    ratio,
    ...space(0, 0),
  });
  if (p.photos.length === 1) {
    const cols: ColumnsBlock = {
      ...(newBlock("columns") as ColumnsBlock),
      layout: "3:2",
      gap: 26,
      cols: [[photo(p.photos[0], p.groups.length ? "6:5" : "4:7")], asides],
      ...space(22, 0),
    };
    out.push(cols);
  } else {
    if (p.photos.length > 1) {
      out.push({
        ...(newBlock("columns") as ColumnsBlock),
        layout: p.photos.length === 3 ? "1:1:1" : "1:1",
        gap: 14,
        cols: p.photos.map((ph) => [photo(ph, RATIO_OF_PHOTOS[p.photos.length])]),
        ...space(22, 0),
      });
    }
    if (asides.length) {
      // Side texts sat in a two-column grid, row by row.
      const cols: Block[][] = [[], []];
      p.asides.forEach((a, i) => cols[i % 2].push(...aside(a)));
      out.push({ ...(newBlock("columns") as ColumnsBlock), layout: "1:1", gap: 28, cols, ...space(22, 0) });
    }
  }
  if (p.groups.length) out.push({ ...(newBlock("menu") as MenuBlock), groups: p.groups, columns: p.groups.length > 1 ? 2 : 1, itemSize: p.groups.length > 1 ? 12.5 : 13.5 });
  if (p.quote || p.quoteNote) {
    out.push({ ...(newBlock("spacer") as SpacerBlock), fill: true });
    out.push({ ...(newBlock("divider") as DividerBlock), ...space(8, 16) });
    if (p.quote) out.push(textBlock("quote", { text: p.quote, ...space(0, 0) }));
    if (p.quoteNote) out.push(textBlock("paragraph", { text: p.quoteNote, size: 11, align: "center", ...space(8, 0) }));
  }
  return out;
}

/** The Story layout (version 1) as blocks: the cover and every page, the same look. */
export function bookFromStory(s: StoryConfig): Book {
  const cover: BookPage = {
    id: "cover",
    kicker: "Cover",
    showHeader: false,
    showFooter: false,
    hidden: false,
    blocks: [
      { ...(newBlock("logo") as LogoBlock), ...space(60, 36) },
      textBlock("title", { text: s.cover.title, size: 38, align: "center", ...space(0, 10) }),
      textBlock("label", { text: s.cover.tagline, align: "center", ...space(0, 0) }),
      ...(s.cover.image !== undefined ? [{ ...(newBlock("image") as ImageBlock), url: s.cover.image, ratio: "16:7" as const, showCaption: false, ...space(44, 22) }] : []),
      textBlock("heading", { text: s.cover.heading, size: 26, align: "center", ...space(0, 12) }),
      textBlock("paragraph", { text: s.cover.text, align: "center", ...space(0, 0) }),
      { ...(newBlock("spacer") as SpacerBlock), fill: true },
      textBlock("label", { text: "{month}  /  Menu", align: "center", ...space(24, 0) }),
    ],
  };
  return {
    version: 2,
    theme: { ...DEFAULT_THEME, fonts: s.fonts },
    footer: s.footer,
    pages: [
      cover,
      ...s.pages.map((p) => ({
        id: p.id === CLOSING_PAGE_ID ? "closing" : p.id,
        kicker: p.kicker,
        showHeader: true,
        showFooter: true,
        hidden: p.hidden,
        blocks: storyPageBlocks(p),
      })),
    ],
    groups: s.groups,
    items: s.items,
  };
}

// ─── Cleaning what's saved ────────────────────────────────────────────────────

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
const url = (v: unknown) => (typeof v === "string" && /^(https?:\/\/|\/)/.test(v) ? v.slice(0, 1000) : null);
const num = (v: unknown, min: number, max: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
const tone = (v: unknown, d: Tone): Tone => (["ink", "muted", "accent", "paper"].includes(v as string) ? (v as Tone) : typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? (v as Tone) : d);
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{1,80}$/.test(v) ? v : newId());
const ALIGNS = ["left", "center", "right"] as const;

function cleanBlock(v: unknown, depth = 0): Block | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const sp = { above: num(o.above, 0, 200, 0), below: num(o.below, 0, 200, 0) };
  switch (o.type) {
    case "text":
      return {
        id: id(o.id),
        type: "text",
        text: str(o.text),
        font: o.font === "heading" ? "heading" : "body",
        size: num(o.size, 6, 96, 12.5),
        weight: ([400, 600, 700] as const).find((w) => w === o.weight) ?? 400,
        italic: bool(o.italic, false),
        upper: bool(o.upper, false),
        tone: tone(o.tone, "ink"),
        align: oneOf(o.align, ALIGNS, "left"),
        ...sp,
      };
    case "image":
      return {
        id: id(o.id),
        type: "image",
        url: url(o.url),
        caption: str(o.caption, 200),
        showCaption: bool(o.showCaption, true),
        ratio: oneOf(o.ratio, IMAGE_RATIOS, "4:3"),
        width: num(o.width, 10, 100, 100),
        align: oneOf(o.align, ALIGNS, "center"),
        ...sp,
      };
    case "logo":
      return { id: id(o.id), type: "logo", width: num(o.width, 30, 400, 130), align: oneOf(o.align, ALIGNS, "center"), ...sp };
    case "menu":
      return {
        id: id(o.id),
        type: "menu",
        groups: Array.isArray(o.groups) ? o.groups.filter((g): g is string => typeof g === "string").map((g) => g.slice(0, 200)).slice(0, 60) : [],
        columns: o.columns === 1 ? 1 : 2,
        showTitles: bool(o.showTitles, true),
        showNotes: bool(o.showNotes, true),
        showPrices: bool(o.showPrices, true),
        showVariants: bool(o.showVariants, true),
        showAddons: bool(o.showAddons, false),
        itemSize: num(o.itemSize, 8, 24, 12.5),
        ...sp,
      };
    case "product":
      return {
        id: id(o.id),
        type: "product",
        productId: typeof o.productId === "string" && /^[0-9a-f-]{36}$/i.test(o.productId) ? o.productId : null,
        showPhoto: bool(o.showPhoto, true),
        ratio: oneOf(o.ratio, IMAGE_RATIOS, "4:3"),
        showDescription: bool(o.showDescription, true),
        showPrice: bool(o.showPrice, true),
        align: oneOf(o.align, ALIGNS, "left"),
        ...sp,
      };
    case "divider":
      return { id: id(o.id), type: "divider", tone: tone(o.tone, "muted"), ...sp };
    case "spacer":
      return { id: id(o.id), type: "spacer", height: num(o.height, 0, 600, 24), fill: bool(o.fill, false) };
    case "columns": {
      if (depth > 0) return null; // columns inside columns: one level only
      const layout = oneOf(o.layout, COLUMN_LAYOUTS, "1:1");
      const n = columnCount(layout);
      const cols = Array.isArray(o.cols) ? o.cols : [];
      return {
        id: id(o.id),
        type: "columns",
        layout,
        gap: num(o.gap, 0, 80, 24),
        valign: oneOf(o.valign, ["top", "center", "bottom"] as const, "top"),
        cols: Array.from({ length: n }, (_, i) => cleanList(cols[i], depth + 1)),
        ...sp,
      };
    }
  }
  return null;
}

function cleanList(v: unknown, depth = 0): Block[] {
  return Array.isArray(v)
    ? v
        .slice(0, 120)
        .map((b) => cleanBlock(b, depth))
        .filter((b): b is Block => !!b)
    : [];
}

/** A saved version 2 book, checked field by field (anything odd is dropped): what the server stores. */
export function cleanBook(v: unknown): Book | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>;
  if (s.version !== 2) return null;
  const t = (s.theme ?? {}) as Record<string, unknown>;
  const f = (t.fonts ?? {}) as Record<string, unknown>;
  // Groups and items: the same rules as the Story layout's.
  const legacy = cleanStory({ groups: s.groups, items: s.items });
  const items: Book["items"] = { ...(legacy?.items ?? {}) };
  if (s.items && typeof s.items === "object")
    for (const [k, it] of Object.entries(s.items as Record<string, unknown>)) {
      if (it && typeof it === "object" && (it as Record<string, unknown>).hidden === true && /^[0-9a-f-]{36}$/i.test(k)) items[k] = { ...items[k], hidden: true };
    }
  const seen = new Set<string>();
  const pages: BookPage[] = (Array.isArray(s.pages) ? s.pages : [])
    .slice(0, 60)
    .map((p) => {
      if (!p || typeof p !== "object") return null;
      const o = p as Record<string, unknown>;
      let pid = id(o.id);
      if (seen.has(pid)) pid = newId("p");
      seen.add(pid);
      return {
        id: pid,
        kicker: str(o.kicker, 200),
        showHeader: bool(o.showHeader, true),
        showFooter: bool(o.showFooter, true),
        hidden: bool(o.hidden, false),
        blocks: cleanList(o.blocks),
      };
    })
    .filter((p): p is BookPage => !!p);
  return {
    version: 2,
    theme: {
      fonts: {
        heading: STORY_HEADING_FONTS.some((x) => x.name === f.heading) ? (f.heading as string) : "",
        body: STORY_BODY_FONTS.some((x) => x.name === f.body) ? (f.body as string) : "",
      },
      paper: hex(t.paper, DEFAULT_THEME.paper),
      ink: hex(t.ink, DEFAULT_THEME.ink),
      accent: hex(t.accent, DEFAULT_THEME.accent),
    },
    footer: str(s.footer, 200),
    pages,
    groups: legacy?.groups ?? {},
    items,
  };
}

/**
 * The book to show: the saved one (a version 1 Story layout is converted),
 * with every category of the menu in a menu block. A menu block keeps only
 * the categories that still exist, each once; a category in no menu block
 * (new, or taken out of one) gets its own page, before the last page when
 * that one lists no menu (the closing page).
 */
export function resolveBook(saved: unknown, menu: StoryBookInput): Book {
  const book = cleanBook(saved) ?? bookFromStory(resolveStory(saved, menu));
  const all = menu.book.flatMap(({ section, groups }) => groups.map((g) => ({ section, title: g.title, key: groupKey(section, g.title) })));
  const exists = new Set(all.map((x) => x.key));
  const placed = new Set<string>();
  const fixed = mapLists(book, (list) =>
    list.map((b) => {
      if (b.type !== "menu") return b;
      const groups = b.groups.filter((k) => exists.has(k) && !placed.has(k));
      groups.forEach((k) => placed.add(k));
      return { ...b, groups };
    }),
  );
  const missing = all.filter((x) => !placed.has(x.key));
  if (!missing.length) return fixed;
  const pages = [...fixed.pages];
  const last = pages[pages.length - 1];
  const at = last && last.id !== "cover" && !allBlocks(last.blocks).some((b) => b.type === "menu") ? pages.length - 1 : pages.length;
  pages.splice(at, 0, ...missing.map((x) => menuPage(x.section, x.title, [x.key])));
  return { ...fixed, pages };
}

// ─── Showing ──────────────────────────────────────────────────────────────────

/** The CSS color for a tone. */
export function toneColor(t: Tone): string {
  return t === "ink" ? "var(--ink)" : t === "muted" ? "var(--muted)" : t === "accent" ? "var(--olive)" : t === "paper" ? "var(--paper)" : t;
}

/** A text with its tokens filled in. */
export function fillTokens(text: string, v: { month: string; brand: string; address: string }) {
  return text.replace(/\{month\}/g, v.month).replace(/\{brand\}/g, v.brand).replace(/\{address\}/g, v.address);
}
