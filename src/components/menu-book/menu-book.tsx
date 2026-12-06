import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatRp } from "@/lib/format";
import { getTenant } from "@/lib/tenant";
import type { MenuBookOptions } from "./themes";


/*
 * A coloured paper prints edge to edge: no page margin, the sheet keeps its
 * padding on every printed page (box-decoration-break), so the colour fills
 * the page instead of sitting inside a white border.
 */
const FULL_BLEED_PRINT = `
  @page { size: A4; margin: 0; }
  /* In the app: framed in the stage, not a full page. */
  .menu-book.preview { min-height: 0; padding: 24px; border-radius: var(--pxl-radius-xl); overflow-x: auto; }
  .menu-book.preview .sheet:last-child { margin-bottom: 0; }

  @media print {
    .menu-book .sheet { padding: 14mm 12mm; min-height: 297mm; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
    .menu-book .cover { min-height: 297mm; }
  }
`;

/*
 * Exception to "no hand-written CSS": an A4 print layout needs @page and print
 * rules, which tokens and inline styles can't express. One markup, four looks
 * (theme-*), each with photos (with-photos) or as a text list (text-only).
 */
const MENU_BOOK_CSS = `
  @page { size: A4; margin: 14mm 12mm; }
  .menu-book { --bg: #f3f2ef; --paper: #fff; --ink: #1c1c1c; --muted: #6b6b6b; --soft: #555; --rule: #1c1c1c; --photo-bg: #efeeeb; --accent: #1c1c1c;
    background: var(--bg); color: var(--ink); font-family: var(--mp-fonts-body, system-ui); min-height: 100vh; flex-shrink: 0; padding: 24px 0 64px;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .menu-book .sheet { width: 210mm; margin: 0 auto 24px; background: var(--paper); padding: 14mm 12mm; box-sizing: border-box; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
  .menu-book .cover { min-height: 297mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 12px; }
  .menu-book .cover-logo { width: 140px; height: auto; margin-bottom: 28px; }
  .menu-book .cover-name { font-size: 28px; font-weight: 700; margin-bottom: 28px; }
  .menu-book .cover h1 { font-size: 44px; font-weight: 500; letter-spacing: .12em; margin: 0; text-transform: uppercase; }
  .menu-book .cover p { margin: 0; font-size: 12px; letter-spacing: .2em; text-transform: uppercase; color: var(--muted); }
  .menu-book .section-title { font-size: 22px; font-weight: 500; letter-spacing: .14em; text-transform: uppercase; margin: 0 0 18px; padding-bottom: 8px; border-bottom: 1px solid var(--rule); }
  .menu-book .group-title { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: var(--muted); margin: 22px 0 10px; }
  .menu-book .card { break-inside: avoid; display: flex; flex-direction: column; }
  .menu-book .photo { aspect-ratio: 1; background: var(--photo-bg); overflow: hidden; flex-shrink: 0; }
  .menu-book .photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .menu-book .name-row { display: flex; align-items: baseline; gap: 8px; font-size: 10.5px; font-weight: 600; }
  .menu-book .name { flex: 0 1 auto; }
  .menu-book .leader { flex: 1; }
  .menu-book .price { flex-shrink: 0; color: var(--accent); }
  .menu-book .desc { font-size: 9px; line-height: 1.45; color: var(--soft); margin-top: 3px; }
  .menu-book .opts { font-size: 8.5px; line-height: 1.45; color: var(--muted); margin-top: 3px; }

  /* With photos: a 3-across grid, photo on top. */
  .menu-book.with-photos .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .menu-book.with-photos .photo + .text { margin-top: 10px; }
  /* Text only: two columns of name · · · price, the description under. */
  .menu-book.text-only .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px 28px; }
  .menu-book.text-only .leader { border-bottom: 1px dotted var(--muted); transform: translateY(-3px); }
  .menu-book.text-only .name-row { font-size: 11.5px; }
  .menu-book.text-only .desc { font-size: 9.5px; }

  /* Modern: bold sans, warm ground, the photo beside the text, two across. */
  .menu-book.theme-modern { --bg: #ece7df; --paper: #faf7f2; --ink: #22201c; --muted: #8a8174; --soft: #5e574d; --rule: #22201c; --photo-bg: #e9e2d7; --accent: #b4502b; }
  .menu-book.theme-modern .cover h1 { font-size: 64px; font-weight: 800; letter-spacing: -.01em; text-transform: none; }
  .menu-book.theme-modern .section-title { font-size: 34px; font-weight: 800; letter-spacing: -.01em; text-transform: none; border-bottom: 0; padding-bottom: 0; }
  .menu-book.theme-modern .group-title { color: var(--accent); font-weight: 700; }
  .menu-book.theme-modern .name-row { font-size: 12px; font-weight: 700; }
  .menu-book.theme-modern.with-photos .grid { grid-template-columns: repeat(2, 1fr); gap: 16px 20px; }
  .menu-book.theme-modern.with-photos .card { flex-direction: row; gap: 12px; align-items: flex-start; }
  .menu-book.theme-modern.with-photos .photo { width: 34%; border-radius: 10px; }
  .menu-book.theme-modern.with-photos .photo + .text { margin-top: 0; flex: 1; }
  .menu-book.theme-modern .desc { font-size: 9.5px; }

  /* Elegant: serif on cream, centred; small round photos beside the text. */
  .menu-book.theme-elegant { --bg: #ebe5d8; --paper: #fbf8f1; --ink: #2b2620; --muted: #8c826f; --soft: #6b6253; --rule: #b9ab8e; --photo-bg: #efe8da; --accent: #2b2620;
    font-family: Georgia, "Times New Roman", serif; }
  .menu-book.theme-elegant .cover h1 { font-weight: 400; font-style: italic; letter-spacing: .04em; text-transform: none; font-size: 56px; }
  .menu-book.theme-elegant .section-title { text-align: center; font-weight: 400; letter-spacing: .3em; border-bottom: 0; padding-bottom: 0; }
  .menu-book.theme-elegant .section-title::after { content: ""; display: block; width: 48px; margin: 10px auto 0; border-bottom: 1px solid var(--rule); }
  .menu-book.theme-elegant .group-title { text-align: center; font-style: italic; text-transform: none; letter-spacing: .04em; font-size: 14px; color: var(--muted); margin-top: 26px; }
  .menu-book.theme-elegant .name-row { font-weight: 400; font-size: 12px; }
  .menu-book.theme-elegant .leader { border-bottom: 1px dotted var(--rule); transform: translateY(-3px); }
  .menu-book.theme-elegant .desc { font-style: italic; }
  .menu-book.theme-elegant.with-photos .grid { grid-template-columns: repeat(2, 1fr); gap: 16px 28px; }
  .menu-book.theme-elegant.with-photos .card { flex-direction: row; gap: 12px; align-items: center; }
  .menu-book.theme-elegant.with-photos .photo { width: 64px; border-radius: 50%; corner-shape: round; }
  .menu-book.theme-elegant.with-photos .photo + .text { margin-top: 0; flex: 1; }
  .menu-book.theme-elegant.text-only .grid { grid-template-columns: 1fr; max-width: 140mm; margin: 0 auto; gap: 14px; }

  /* Dark: charcoal pages, gold prices, photos in the grid. */
  .menu-book.theme-dark { --bg: #0e0e0e; --paper: #1a1918; --ink: #f2efe9; --muted: #a39b8b; --soft: #c9c2b5; --rule: #c8a45c; --photo-bg: #262422; --accent: #d6b26a; }
  .menu-book.theme-dark .section-title { color: var(--accent); border-bottom-color: var(--rule); }
  .menu-book.theme-dark .cover h1 { color: var(--accent); }
  .menu-book.theme-dark.with-photos .photo { border-radius: 6px; }
  .menu-book.theme-dark .cover-logo { filter: invert(1) brightness(1.6); }

  @media print {
    html, body { background: var(--paper, #fff) !important; }
    .menu-book { background: var(--paper); padding: 0; }
    .menu-book .sheet { width: auto; margin: 0; padding: 0; box-shadow: none; }
    .menu-book .sheet + .sheet { break-before: page; }
    .menu-book .cover { min-height: 260mm; }
    .menu-book [data-no-print] { display: none !important; }
  }
`;

type MenuProduct = {
  id: string;
  name: string;
  description: string | null;
  sell_price: number | null;
  image_url: string | null;
  product_kind: string | null;
  station: string | null;
  variant_price_each: boolean | null;
  category: { name: string } | null;
  /** Its active variants (Hot, Iced; Regular, Large), each with its own price when the product prices per variant. */
  variants: { id: string; label: string; price: number | null }[];
  /** The add-ons offered with it, at their price on this product. */
  addons: { name: string; price: number }[];
};

/**
 * A photo at print size: 640px wide through Next's image optimizer, not the
 * original upload (some are ~2 MB; all of them together ~130 MB), so the
 * saved PDF stays small enough to send.
 */
export function menuPhoto(url: string) {
  return `/_next/image?url=${encodeURIComponent(url)}&w=640&q=75`;
}

/**
 * A product's variants as one line: "Hot · Iced", or with their prices when
 * the product prices per variant and they differ ("Regular Rp45.000 · Large Rp55.000").
 */
export function variantLine(p: Pick<MenuProduct, "variants" | "variant_price_each">): string {
  if (!p.variants.length) return "";
  const prices = new Set(p.variants.map((v) => v.price));
  const priced = !!p.variant_price_each && prices.size > 1;
  return p.variants.map((v) => (priced && v.price != null ? `${v.label} ${formatRp(v.price)}` : v.label)).join(" · ");
}

/** A product's add-ons as one line: "Extra shot +Rp8.000 · Oat milk +Rp10.000". */
export function addonLine(p: Pick<MenuProduct, "addons">): string {
  return p.addons.map((a) => (a.price > 0 ? `${a.name} +${formatRp(a.price)}` : a.name)).join(" · ");
}

/** The price shown beside the name: the product's, or "from" the lowest variant price when they differ. */
export function priceLabel(p: Pick<MenuProduct, "sell_price" | "variants" | "variant_price_each">): string | null {
  if (p.variant_price_each) {
    const prices = p.variants.map((v) => v.price).filter((x): x is number => x != null);
    if (prices.length && new Set(prices).size > 1) return `from ${formatRp(Math.min(...prices))}`;
    if (prices.length) return formatRp(prices[0]);
  }
  return p.sell_price != null ? formatRp(Number(p.sell_price)) : null;
}

/** The book's big groups, in this order (owner). */
type Section = "Food" | "Drinks" | "Dessert";

export type MenuBookData = Awaited<ReturnType<typeof loadMenuBook>>;

/**
 * The menu: every active, sellable product (no add-ons), by section (Food /
 * Drinks / Dessert: from the product's station, Dessert from its category),
 * then sets before à la carte, then category; and the cover's name and logo.
 * `supabase` reads as the signed-in user, or a service client pinned to the
 * tenant for the public menu.
 */
export async function loadMenuBook(supabase: SupabaseClient, tenantId: string) {
  const { data } = await supabase
    .from("items")
    .select("id, name, description, sell_price, image_url, product_kind, station, is_addon, status, variant_price_each, category:categories(name)")
    .eq("type", "product")
    .eq("is_sellable", true)
    .is("deleted_at", null)
    .order("name");
  // On the menu: active (not draft/archived), not an add-on.
  const products = ((data ?? []) as unknown as (MenuProduct & { is_addon: boolean | null; status: string | null })[]).filter(
    (p) => !p.is_addon && (p.status ?? "active") === "active",
  );

  // Variants (by their option values) and add-ons (active ones, at this product's price).
  const ids = products.map((p) => p.id);
  const [{ data: variantRows }, { data: valueRows }, { data: addonRows }] = await Promise.all([
    ids.length
      ? supabase.from("product_variants").select("id, product_id, value_ids, price, position, is_active").in("product_id", ids).eq("is_active", true).order("position")
      : Promise.resolve({ data: [] }),
    supabase.from("product_option_values").select("id, name"),
    ids.length
      ? supabase
          .from("product_addons")
          .select("product_id, price, addon:items!product_addons_addon_id_fkey(name, is_addon, status, deleted_at)")
          .in("product_id", ids)
      : Promise.resolve({ data: [] }),
  ]);
  const valueName = new Map(((valueRows ?? []) as { id: string; name: string }[]).map((v) => [v.id, v.name]));
  const variantsOf = new Map<string, MenuProduct["variants"]>();
  for (const v of (variantRows ?? []) as { id: string; product_id: string; value_ids: string[]; price: number | null }[]) {
    const label = v.value_ids.map((id) => valueName.get(id) ?? "").filter(Boolean).join(" / ");
    if (!label) continue;
    variantsOf.set(v.product_id, [...(variantsOf.get(v.product_id) ?? []), { id: v.id, label, price: v.price == null ? null : Number(v.price) }]);
  }
  const addonsOf = new Map<string, MenuProduct["addons"]>();
  for (const a of (addonRows ?? []) as unknown as {
    product_id: string;
    price: number;
    addon: { name: string; is_addon: boolean; status: string | null; deleted_at: string | null } | null;
  }[]) {
    if (!a.addon || !a.addon.is_addon || a.addon.deleted_at || (a.addon.status ?? "active") !== "active") continue;
    addonsOf.set(a.product_id, [...(addonsOf.get(a.product_id) ?? []), { name: a.addon.name, price: Number(a.price) }]);
  }
  for (const p of products) {
    p.variants = variantsOf.get(p.id) ?? [];
    p.addons = (addonsOf.get(p.id) ?? []).sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
  }

  // A category stays together: it goes where most of its products' stations
  // say (bar → Drinks, kitchen → Food); a category with no station is Food.
  const stationByCategory = new Map<string, Map<string, number>>();
  for (const p of products) {
    if (!p.station) continue;
    const cat = p.category?.name ?? "";
    const m = stationByCategory.get(cat) ?? new Map<string, number>();
    m.set(p.station, (m.get(p.station) ?? 0) + 1);
    stationByCategory.set(cat, m);
  }
  function sectionOf(p: MenuProduct): Section {
    const cat = p.category?.name ?? "";
    if (/dessert/i.test(cat)) return "Dessert";
    const counts = stationByCategory.get(cat);
    const bar = counts?.get("bar") ?? 0;
    const kitchen = counts?.get("kitchen") ?? 0;
    return bar > kitchen ? "Drinks" : "Food";
  }

  // Section → Sets / À la carte → category → products.
  type Group = { title: string; products: MenuProduct[] };
  const book = (["Food", "Drinks", "Dessert"] as Section[])
    .map((section) => {
      const inSection = products.filter((p) => sectionOf(p) === section);
      const groups: Group[] = [];
      const sets = inSection.filter((p) => p.product_kind === "set");
      if (sets.length) groups.push({ title: "Sets", products: sets });
      const byCat = new Map<string, MenuProduct[]>();
      for (const p of inSection.filter((x) => x.product_kind !== "set")) {
        const cat = p.category?.name ?? "Others";
        byCat.set(cat, [...(byCat.get(cat) ?? []), p]);
      }
      for (const [title, list] of [...byCat.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
        groups.push({ title, products: list });
      }
      return { section, groups };
    })
    .filter((s) => s.groups.length > 0);

  const today = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(new Date());

  // The cover carries the cafe's own logo (General settings), or its name when
  // it has none. Machimoto keeps the mark its printed menu has always used.
  const [{ data: settings }, tenant] = await Promise.all([
    supabase.from("business_settings").select("name, logo_url").eq("id", 1).maybeSingle(),
    getTenant(tenantId),
  ]);
  const brand = { name: (settings?.name as string | undefined) || tenant?.name || "", logoUrl: (settings?.logo_url as string | null | undefined) ?? null };
  const coverLogo = tenant?.slug === "machimoto" ? "/logo-machimoto.svg" : brand.logoUrl;
  return { book, today, brand, coverLogo };

}

/**
 * The menu book as A4 pages to save as PDF: shown in the app (`preview`,
 * framed in the stage), on the signed-in print page (/print/menu-book) and the
 * public one (/menu/[slug]/pdf), so the PDF holds only the book.
 */
export function MenuBook({
  data,
  full,
  theme,
  photos,
  preview = false,
  before,
}: MenuBookOptions & { data: MenuBookData; preview?: boolean; /** Above the cover, not printed (the print page's bar). */ before?: ReactNode }) {
  const { book, today, brand, coverLogo } = data;
  return (
    <div className={`menu-book theme-${theme} ${photos ? "with-photos" : "text-only"}${preview ? " preview" : ""}`}>
      {/* Exception to "no hand-written CSS": an A4 print layout needs @page and
          print rules, which tokens and inline styles can't express. */}
      <style>{theme === "classic" ? MENU_BOOK_CSS : MENU_BOOK_CSS + FULL_BLEED_PRINT}</style>

      {before}
      <section className="sheet cover">
        {/* eslint-disable-next-line @next/next/no-img-element -- printed as-is */}
        {coverLogo ? <img src={coverLogo} alt={brand.name || "Logo"} className="cover-logo" /> : <p className="cover-name">{brand.name}</p>}
        <h1>Menu</h1>
        <p>{today}</p>
      </section>

      {book.map(({ section, groups }) => (
        <section key={section} className="sheet">
          <h2 className="section-title">{section}</h2>
          {groups.map((g) => (
            <div key={g.title}>
              <h3 className="group-title">{g.title}</h3>
              <div className="grid">
                {g.products.map((p) => (
                  <article key={p.id} className="card">
                    {photos && (
                      <div className="photo">
                        {/* eslint-disable-next-line @next/next/no-img-element -- printed as-is; next/image would lazy-load past the print */}
                        {p.image_url && <img src={full ? p.image_url : menuPhoto(p.image_url)} alt={p.name} />}
                      </div>
                    )}
                    <div className="text">
                      <div className="name-row">
                        <span className="name">{p.name}</span>
                        <span className="leader" aria-hidden="true" />
                        {priceLabel(p) && <span className="price">{priceLabel(p)}</span>}
                      </div>
                      {p.description && <div className="desc">{p.description}</div>}
                      {p.variants.length > 0 && <div className="opts">{variantLine(p)}</div>}
                      {p.addons.length > 0 && <div className="opts">Add-ons: {addonLine(p)}</div>}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
