import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { itemPerms } from "@/lib/permissions";
import { formatRp } from "@/lib/format";
import { getBusinessBrand } from "@/app/actions/business-settings";
import { getTenant } from "@/lib/tenant";
import { MenuBookToolbar } from "./toolbar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu book" };

type MenuProduct = {
  id: string;
  name: string;
  description: string | null;
  sell_price: number | null;
  image_url: string | null;
  product_kind: string | null;
  station: string | null;
  category: { name: string } | null;
};

/**
 * A photo at print size: 640px wide through Next's image optimizer, not the
 * original upload (some are ~2 MB; all of them together ~130 MB), so the
 * saved PDF stays small enough to send.
 */
function menuPhoto(url: string) {
  return `/_next/image?url=${encodeURIComponent(url)}&w=640&q=75`;
}

/** The book's big groups, in this order (owner). */
type Section = "Food" | "Drinks" | "Dessert";

/**
 * The menu book: every product on the menu, as A4 pages to save as PDF and
 * send to customers who want to book. Grouped by section (Food / Drinks /
 * Dessert: from the product's station, Dessert from its category), then sets
 * before à la carte, then category. Each product: its photo, then its
 * name, price and description (no line under the photo). Rendered outside the app shell so the printed
 * PDF holds only the book.
 */
export default async function MenuBookPage({ searchParams }: { searchParams: Promise<{ size?: string }> }) {
  // Small (the default): photos resized to send it; full: the original photos.
  const full = (await searchParams).size === "full";
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!itemPerms(profile, "product").view) redirect("/inventory/products");

  const supabase = await createClient();
  const { data } = await supabase
    .from("items")
    .select("id, name, description, sell_price, image_url, product_kind, station, is_addon, status, category:categories(name)")
    .eq("type", "product")
    .eq("is_sellable", true)
    .is("deleted_at", null)
    .order("name");
  // On the menu: active (not draft/archived), not an add-on.
  const products = ((data ?? []) as unknown as (MenuProduct & { is_addon: boolean | null; status: string | null })[]).filter(
    (p) => !p.is_addon && (p.status ?? "active") === "active",
  );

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
  const [brand, tenant] = await Promise.all([getBusinessBrand(), getTenant(profile.tenant_id)]);
  const coverLogo = tenant?.slug === "machimoto" ? "/logo-machimoto.svg" : brand.logoUrl;

  return (
    <div className="menu-book">
      {/* Exception to "no hand-written CSS": an A4 print layout needs @page and
          print rules, which tokens and inline styles can't express. */}
      <style>{`
        @page { size: A4; margin: 14mm 12mm; }
        .menu-book { background: #f3f2ef; color: #1c1c1c; font-family: var(--mp-fonts-body, system-ui); min-height: 100vh; padding: 24px 0 64px; }
        .menu-book .sheet { width: 210mm; margin: 0 auto 24px; background: #fff; padding: 14mm 12mm; box-sizing: border-box; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
        .menu-book .cover { min-height: 297mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 12px; }
        .menu-book .cover-logo { width: 140px; height: auto; margin-bottom: 28px; }
        .menu-book .cover-name { font-size: 28px; font-weight: 700; margin-bottom: 28px; }
        .menu-book .cover h1 { font-size: 44px; font-weight: 500; letter-spacing: .12em; margin: 0; text-transform: uppercase; }
        .menu-book .cover p { margin: 0; font-size: 12px; letter-spacing: .2em; text-transform: uppercase; color: #6b6b6b; }
        .menu-book .section-title { font-size: 22px; font-weight: 500; letter-spacing: .14em; text-transform: uppercase; margin: 0 0 18px; padding-bottom: 8px; border-bottom: 1px solid #1c1c1c; }
        .menu-book .group-title { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: #6b6b6b; margin: 22px 0 10px; }
        .menu-book .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
        .menu-book .card { break-inside: avoid; display: flex; flex-direction: column; }
        .menu-book .photo { aspect-ratio: 1; background: #efeeeb; overflow: hidden; }
        .menu-book .photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .menu-book .photo + .name-row { margin-top: 10px; }
        .menu-book .name-row { display: flex; justify-content: space-between; gap: 8px; font-size: 10.5px; font-weight: 600; }
        .menu-book .desc { font-size: 9px; line-height: 1.45; color: #555; margin-top: 3px; }
        @media print {
          html, body { background: #fff !important; }
          .menu-book { background: #fff; padding: 0; }
          .menu-book .sheet { width: auto; margin: 0; padding: 0; box-shadow: none; }
          .menu-book .sheet + .sheet { break-before: page; }
          .menu-book .cover { min-height: 260mm; }
          .menu-book [data-no-print] { display: none !important; }
        }
      `}</style>

      <Suspense fallback={null}>
        <MenuBookToolbar size={full ? "full" : "small"} />
      </Suspense>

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
                    <div className="photo">
                      {/* eslint-disable-next-line @next/next/no-img-element -- printed as-is; next/image would lazy-load past the print */}
                      {p.image_url && <img src={full ? p.image_url : menuPhoto(p.image_url)} alt={p.name} />}
                    </div>
                    <div className="name-row">
                      <span>{p.name}</span>
                      {p.sell_price != null && <span>{formatRp(Number(p.sell_price))}</span>}
                    </div>
                    {p.description && <div className="desc">{p.description}</div>}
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
