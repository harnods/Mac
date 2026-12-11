import type { CSSProperties } from "react";
import { addonLine, menuPhoto, priceLabel, variantLine, type MenuBookData } from "./menu-book";
import { formatK, type PriceFormat } from "./format";
import { storyFontsHref, storyFontVars } from "./story";
import type { MenuBookTheme } from "./themes";
import { PublicMenuBar } from "./public-menu-bar";

/*
 * Exception to "no hand-written CSS": a public page outside the app shell, in
 * the tenant's menu book theme, laid out for a phone (one column, section
 * chips, the photo beside the text).
 */
const MOBILE_CSS = `
  .m-menu { --bg: #fff; --ink: #1c1c1c; --muted: #6b6b6b; --soft: #555; --rule: #e6e4df; --photo-bg: #efeeeb; --accent: #1c1c1c; --chip: #f3f2ef;
    background: var(--bg); color: var(--ink); font-family: var(--mp-fonts-body, system-ui); min-height: 100vh; flex-shrink: 0; }
  .m-menu .m-wrap { max-width: 640px; margin: 0 auto; padding: 0 16px 96px; }
  /* Share and Save as PDF, pinned to the bottom of the screen. */
  .m-menu .m-bottom { position: fixed; left: 0; right: 0; bottom: 0; z-index: 3; display: flex; justify-content: center; gap: 8px;
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); background: var(--bg); border-top: 1px solid var(--rule); }
  .m-menu .m-head { text-align: center; padding: 32px 0 20px; }
  .m-menu .m-logo { width: 96px; height: auto; margin: 0 auto 12px; display: block; }
  .m-menu .m-name { font-size: 22px; font-weight: 700; margin: 0 0 4px; }
  .m-menu .m-sub { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; color: var(--muted); margin: 0; }
  .m-menu .m-bar { position: sticky; top: 0; z-index: 2; background: var(--bg); border-bottom: 1px solid var(--rule); padding: 10px 0; display: flex; flex-direction: column; gap: 10px; }
  .m-menu .m-chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
  .m-menu .m-chip { flex-shrink: 0; padding: 6px 14px; border-radius: 999px; background: var(--chip); color: var(--ink); font-size: 13px; text-decoration: none; }
  .m-menu .m-section { scroll-margin-top: 64px; padding-top: 24px; }
  .m-menu .m-section h2 { font-size: 20px; font-weight: 700; margin: 0 0 4px; }
  .m-menu .m-group { font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: var(--muted); margin: 18px 0 4px; }
  .m-menu .m-item { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--rule); }
  .m-menu .m-item:last-child { border-bottom: 0; }
  .m-menu .m-text { flex: 1; min-width: 0; }
  .m-menu .m-row { display: flex; align-items: baseline; gap: 8px; }
  .m-menu .m-iname { font-size: 15px; font-weight: 600; }
  .m-menu .m-leader { flex: 1; }
  .m-menu .m-price { font-size: 14px; font-weight: 600; color: var(--accent); white-space: nowrap; }
  .m-menu .m-desc { font-size: 13px; line-height: 1.45; color: var(--soft); margin-top: 3px; }
  .m-menu .m-opts { font-size: 12px; line-height: 1.45; color: var(--muted); margin-top: 4px; }
  .m-menu .m-photo { width: 88px; height: 88px; border-radius: 10px; overflow: hidden; background: var(--photo-bg); flex-shrink: 0; }
  .m-menu .m-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  /* With photos the price sits under the name; text only, name · · · price on one line. */
  .m-menu.with-photos .m-row { flex-direction: column; gap: 2px; }
  .m-menu.with-photos .m-leader { display: none; }
  .m-menu.text-only .m-leader { border-bottom: 1px dotted var(--muted); transform: translateY(-4px); }
  .m-menu .m-foot { text-align: center; font-size: 12px; color: var(--muted); padding-top: 32px; }

  .m-menu.theme-modern { --bg: #faf7f2; --ink: #22201c; --muted: #8a8174; --soft: #5e574d; --rule: #e9e2d7; --photo-bg: #e9e2d7; --accent: #b4502b; --chip: #efe8dc; }
  .m-menu.theme-modern .m-section h2 { font-size: 26px; font-weight: 800; }
  .m-menu.theme-modern .m-group { color: var(--accent); font-weight: 700; }
  .m-menu.theme-elegant { --bg: #fbf8f1; --ink: #2b2620; --muted: #8c826f; --soft: #6b6253; --rule: #e6dcc8; --photo-bg: #efe8da; --accent: #2b2620; --chip: #f1ebdd;
    font-family: Georgia, "Times New Roman", serif; }
  .m-menu.theme-elegant .m-section h2 { text-align: center; font-weight: 400; letter-spacing: .24em; text-transform: uppercase; font-size: 18px; }
  .m-menu.theme-elegant .m-group { text-align: center; font-style: italic; text-transform: none; letter-spacing: .04em; font-size: 14px; }
  .m-menu.theme-elegant .m-iname, .m-menu.theme-elegant .m-price { font-weight: 400; }
  .m-menu.theme-elegant .m-desc { font-style: italic; }
  .m-menu.theme-elegant .m-photo { border-radius: 50%; corner-shape: round; }
  .m-menu.theme-dark { --bg: #1a1918; --ink: #f2efe9; --muted: #a39b8b; --soft: #c9c2b5; --rule: #2e2c29; --photo-bg: #262422; --accent: #d6b26a; --chip: #262422; }
  .m-menu.theme-dark .m-section h2 { color: var(--accent); }
  .m-menu.theme-dark .m-logo { filter: invert(1) brightness(1.6); }
  /* Story: cream paper, serif titles in olive, bold prices. */
  .m-menu.theme-story { --serif: Georgia, "Times New Roman", serif; font-family: var(--sans, var(--mp-fonts-body, system-ui)); --bg: #f7f3ec; --ink: #2b2a26; --muted: #706c62; --soft: #706c62; --rule: #e4ddd0; --photo-bg: #e7e1d5; --accent: #2b2a26; --chip: #ece6da; }
  .m-menu.theme-story .m-section h2, .m-menu.theme-story .m-name { font-family: var(--serif); font-weight: 400; }
  .m-menu.theme-story .m-section h2 { font-size: 26px; }
  .m-menu.theme-story .m-group { font-family: var(--serif); text-transform: none; letter-spacing: 0; font-size: 20px; color: #5f6148; }
  .m-menu.theme-story .m-iname { font-weight: 600; }
  .m-menu.theme-story .m-price { font-weight: 400; }
`;

/** The public menu on a phone: the tenant's menu in its theme, with photos or as text only. */
export function MobileMenu({ data, theme, photos, slug }: { data: MenuBookData; theme: MenuBookTheme; photos: boolean; slug: string }) {
  const { book, brand, coverLogo } = data;
  // Story: prices in thousands (35k) and the book's Google fonts.
  const story = theme === "story";
  const fmt: PriceFormat | undefined = story ? formatK : undefined;
  const fontsHref = story ? storyFontsHref(data.story.theme.fonts) : null;
  const vars = story ? storyFontVars(data.story.theme.fonts) : {};
  const fontStyle = {
    ...(vars.serif ? { "--serif": vars.serif } : {}),
    ...(vars.sans ? { "--sans": vars.sans } : {}),
  } as CSSProperties;
  return (
    <div className={`m-menu theme-${theme} ${photos ? "with-photos" : "text-only"}`} style={fontStyle}>
      <style>{MOBILE_CSS}</style>
      {fontsHref && <link rel="stylesheet" href={fontsHref} precedence="default" />}
      <div className="m-wrap">
        <header className="m-head">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small logo, as uploaded */}
          {coverLogo && <img src={coverLogo} alt="" className="m-logo" />}
          {brand.name && <p className="m-name">{brand.name}</p>}
          <p className="m-sub">Menu</p>
        </header>

        {book.length > 1 && (
          <div className="m-bar">
            <nav className="m-chips" aria-label="Sections">
              {book.map(({ section }) => (
                <a key={section} className="m-chip" href={`#${section.toLowerCase()}`}>
                  {section}
                </a>
              ))}
            </nav>
          </div>
        )}

        {book.length === 0 && <p className="m-foot">The menu is being updated. Check back soon.</p>}
        {book.map(({ section, groups }) => (
          <section key={section} id={section.toLowerCase()} className="m-section">
            <h2>{section}</h2>
            {groups.map((g) => (
              <div key={g.title}>
                <h3 className="m-group">{g.title}</h3>
                {g.products.map((p) => (
                  <article key={p.id} className="m-item">
                    <div className="m-text">
                      <div className="m-row">
                        <span className="m-iname">{p.name}</span>
                        <span className="m-leader" aria-hidden="true" />
                        {priceLabel(p, fmt) && <span className="m-price">{priceLabel(p, fmt)}</span>}
                      </div>
                      {p.description && <div className="m-desc">{p.description}</div>}
                      {p.variants.length > 0 && <div className="m-opts">{variantLine(p, fmt)}</div>}
                      {p.addons.length > 0 && <div className="m-opts">Add-ons: {addonLine(p, fmt)}</div>}
                    </div>
                    {photos && p.image_url && (
                      <div className="m-photo">
                        {/* eslint-disable-next-line @next/next/no-img-element -- resized by the image optimizer */}
                        <img src={menuPhoto(p.image_url)} alt={p.name} loading="lazy" />
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ))}
          </section>
        ))}
      </div>
      <PublicMenuBar slug={slug} title={brand.name ? `${brand.name} menu` : "Menu"} />
    </div>
  );
}
