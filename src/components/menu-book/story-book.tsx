"use client";

import { createElement, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { formatK, menuPhoto, priceLabel, variantLine } from "./format";
import { groupKey, storyFontsHref, storyFontVars, type StoryConfig, type StoryPage, type StoryPhoto } from "./story";

/*
 * Exception to "no hand-written CSS": an A4 print layout needs @page and print
 * rules. The Story look: cream paper, serif titles in olive, photos with
 * captions, name and price rows, a footer with the month and page number.
 * In edit mode (the canvas) texts and photos show what can be clicked.
 */
const STORY_CSS = `
  @page { size: A4; margin: 0; }
  .story-book { --paper: #f7f3ec; --ink: #2b2a26; --muted: #706c62; --olive: #5f6148; --rule: #dcd5c8; --photo-bg: #e7e1d5;
    --serif: Georgia, "Times New Roman", serif; --sans: var(--mp-fonts-body, system-ui);
    background: #e9e4da; color: var(--ink); font-family: var(--sans); min-height: 100vh; flex-shrink: 0; padding: 24px 0 64px;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .story-book.preview { min-height: 0; padding: 24px; border-radius: var(--pxl-radius-xl); overflow-x: auto; }
  .story-book .sb-sheet { width: 210mm; min-height: 297mm; margin: 0 auto 24px; background: var(--paper); padding: 14mm 14mm 11mm; box-sizing: border-box;
    display: flex; flex-direction: column; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
  .story-book .sb-sheet:last-child { margin-bottom: 0; }
  .story-book .sb-sheet.is-hidden { opacity: .45; }

  .story-book .sb-cover { align-items: center; text-align: center; padding-top: 22mm; }
  .story-book .sb-logo { width: 130px; height: auto; margin-bottom: 36px; }
  .story-book .sb-brandname { font-family: var(--serif); font-size: 26px; margin: 0 0 36px; }
  .story-book .sb-cover-title { font-family: var(--serif); font-weight: 400; font-size: 38px; margin: 0 0 10px; line-height: 1.15; }
  .story-book .sb-tagline { font-size: 11px; font-weight: 700; letter-spacing: .03em; text-transform: uppercase; color: var(--olive); margin: 0; }
  .story-book .sb-hero { width: 100%; margin: 44px 0 22px; }
  .story-book .sb-hero .sb-img { aspect-ratio: 16 / 7; }
  .story-book .sb-cover-heading { font-family: var(--serif); font-weight: 400; font-size: 26px; color: var(--olive); margin: 0 0 12px; }
  .story-book .sb-cover-text { font-size: 12.5px; line-height: 1.65; color: var(--muted); max-width: 160mm; margin: 0 auto; white-space: pre-line; }
  .story-book .sb-cover-foot { margin-top: auto; padding-top: 24px; font-size: 11px; font-weight: 700; letter-spacing: .03em; text-transform: uppercase; color: var(--olive); }

  .story-book .sb-head { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding-bottom: 9px; border-bottom: 1px solid var(--rule);
    font-size: 9.5px; text-transform: uppercase; color: var(--muted); }
  .story-book .sb-brand { font-weight: 700; letter-spacing: .3em; color: var(--olive); }
  .story-book .sb-title { font-family: var(--serif); font-weight: 400; font-size: 34px; line-height: 1.15; margin: 22px 0 10px; }
  .story-book .sb-intro { font-size: 12.5px; line-height: 1.6; color: var(--muted); margin: 0; white-space: pre-line; }
  .story-book .sb-photos { display: grid; gap: 14px; margin-top: 22px; }
  .story-book .sb-photos.n2 { grid-template-columns: 1fr 1fr; }
  .story-book .sb-photos.n2 .sb-img { aspect-ratio: 4 / 3.3; }
  .story-book .sb-photos.n3 { grid-template-columns: repeat(3, 1fr); }
  .story-book .sb-photos.n3 .sb-img { aspect-ratio: 1; }
  .story-book .sb-feature { display: grid; grid-template-columns: 3fr 2.2fr; gap: 26px; margin-top: 22px; align-items: start; }
  .story-book .sb-feature .sb-img { aspect-ratio: 6 / 5; }
  .story-book .sb-feature.tall .sb-img { aspect-ratio: 4 / 7; }
  .story-book .sb-figure { margin: 0; min-width: 0; }
  .story-book .sb-img { background: var(--photo-bg); overflow: hidden; position: relative; }
  .story-book .sb-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .story-book .sb-cap { font-size: 8px; color: var(--muted); margin-top: 4px; min-height: 1em; }
  .story-book .sb-asides { display: flex; flex-direction: column; gap: 30px; padding-top: 4px; }
  .story-book .sb-asides-row { margin-top: 22px; }
  .story-book .sb-asides-row .sb-asides { display: grid; grid-template-columns: 1fr 1fr; gap: 24px 28px; }
  .story-book .sb-aside-title { font-family: var(--serif); font-weight: 400; font-size: 23px; color: var(--olive); margin: 0 0 10px; }
  .story-book .sb-aside-text { font-size: 12.5px; line-height: 1.6; color: var(--muted); margin: 0; white-space: pre-line; }

  .story-book .sb-groups { margin-top: 10px; }
  .story-book .sb-groups.cols { column-count: 2; column-gap: 28px; }
  .story-book .sb-group { break-inside: avoid; padding-top: 12px; }
  .story-book .sb-group-title { font-family: var(--serif); font-weight: 400; font-size: 25px; line-height: 1.2; color: var(--olive); margin: 0 0 6px; }
  .story-book .sb-note { font-size: 11px; line-height: 1.5; color: var(--muted); margin: 0 0 12px; }
  .story-book .sb-item { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-size: 12.5px; padding: 4px 0; break-inside: avoid; }
  .story-book .sb-groups.single .sb-item { font-size: 13.5px; padding: 8px 0; }
  .story-book .sb-name { font-weight: 600; }
  .story-book .sb-price { font-weight: 400; white-space: nowrap; }
  .story-book .sb-opts { display: block; font-size: 9.5px; color: var(--muted); margin-top: 2px; }
  .story-book .sb-desc { display: block; font-size: 10px; line-height: 1.45; font-weight: 400; color: var(--muted); margin: 2px 0 0; white-space: pre-line; }

  .story-book .sb-grow { flex: 1; min-height: 16px; }
  .story-book .sb-quote { border-top: 1px solid var(--rule); padding-top: 16px; margin-top: 8px; text-align: center; }
  .story-book .sb-quote-text { font-family: var(--serif); font-style: italic; font-size: 19px; color: var(--olive); margin: 0; }
  .story-book .sb-quote-note { font-size: 11px; line-height: 1.6; color: var(--muted); margin: 8px 0 0; white-space: pre-line; }
  .story-book .sb-foot { margin-top: 28px; padding-top: 10px; border-top: 1px solid var(--rule); display: flex; justify-content: space-between; gap: 16px;
    font-size: 9px; text-transform: uppercase; color: var(--muted); }
  .story-book .sb-num { font-weight: 700; color: var(--olive); }

  /* The canvas: what can be clicked shows on hover; an empty text keeps a box to click. */
  .story-book .sb-tools { width: 210mm; margin: 0 auto 8px; }
  .story-book.editing [data-ed] { border-radius: 2px; outline: 1px dashed transparent; outline-offset: 2px; cursor: text; }
  .story-book.editing [data-ed]:hover { outline-color: #8a8fa8; }
  .story-book.editing [data-ed]:focus { outline: 2px solid #4b61dd; }
  .story-book.editing .sb-item { position: relative; }
  .story-book.editing .sb-item-tools { position: absolute; right: 100%; top: 50%; transform: translateY(-50%); margin-right: 2px; opacity: 0; transition: opacity .15s; }
  .story-book.editing .sb-item:hover .sb-item-tools, .story-book.editing .sb-item-tools:focus-within { opacity: 1; }
  .story-book.editing .ed-empty { min-height: 1.3em; min-width: 40px; outline-color: #b8b1a2; }
  .story-book.editing .sb-img.pickable { cursor: pointer; }
  .story-book.editing .sb-img.pickable::after { content: "Replace photo"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
    background: rgba(30, 30, 30, .45); color: #fff; font-size: 13px; font-weight: 600; opacity: 0; transition: opacity .15s; }
  .story-book.editing .sb-img.pickable.empty::after { content: "Add photo"; opacity: 1; background: transparent; color: var(--muted); }
  .story-book.editing .sb-img.pickable:hover::after, .story-book.editing .sb-img.pickable:focus-visible::after { opacity: 1; }

  @media print {
    html, body { background: var(--paper, #f7f3ec) !important; }
    .story-book { background: #f7f3ec; padding: 0; min-height: 0; }
    .story-book .sb-sheet { margin: 0; box-shadow: none; min-height: 296mm; break-after: page; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
    .story-book .sb-sheet:last-child { break-after: auto; }
    .story-book [data-no-print] { display: none !important; }
  }
`;

/** The products as the story reads them. */
type StoryProduct = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  sell_price: number | null;
  variant_price_each: boolean | null;
  variants: { id: string; label: string; price: number | null }[];
  addons: { name: string; price: number }[];
};

export type StoryBookData = {
  book: {
    section: string;
    groups: { title: string; products: StoryProduct[] }[];
  }[];
  today: string;
  brand: { name: string; logoUrl: string | null };
  coverLogo: string | null;
};

/** Editing on the canvas: change the config, open the photo picker, and the bars above each page. */
export type StoryEdit = {
  update: (fn: (s: StoryConfig) => StoryConfig) => void;
  pickPhoto: (where: "cover" | string, index: number) => void;
  /** The control beside a product's line: show or hide its description. */
  itemTools: (productId: string, shown: boolean) => ReactNode;
  tools: (page: StoryPage, index: number, number: number | null) => ReactNode;
  coverTools?: ReactNode;
  end?: ReactNode;
};

/**
 * A text on the page. On the canvas it's typed into in place; on blur the
 * change is kept (Enter ends a one-line text). Empty: hidden when shown, an
 * empty box to click on the canvas.
 */
function Ed({
  edit,
  value,
  onChange,
  as = "p",
  className,
  multiline = false,
  label,
}: {
  edit: boolean;
  value: string;
  onChange: (v: string) => void;
  as?: "p" | "h1" | "h2" | "h3" | "div" | "span" | "figcaption";
  className: string;
  multiline?: boolean;
  label: string;
}) {
  if (!edit) return value ? createElement(as, { className }, value) : null;
  return createElement(
    as,
    {
      key: value,
      className: value ? className : `${className} ed-empty`,
      "data-ed": "",
      role: "textbox",
      "aria-label": label,
      title: value ? undefined : label,
      "aria-multiline": multiline || undefined,
      contentEditable: "plaintext-only",
      suppressContentEditableWarning: true,
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      },
      onBlur: (e: React.FocusEvent<HTMLElement>) => {
        const v = e.currentTarget.innerText
          .replace(/ /g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (v !== value) onChange(v);
      },
    },
    value,
  );
}

/** A photo: shown at print size (or full size), clicked on the canvas to replace it. */
function Photo({
  photo,
  full,
  edit,
  onPick,
  onCaption,
  caption = true,
}: {
  photo: StoryPhoto;
  full: boolean;
  edit: boolean;
  onPick: () => void;
  onCaption: (v: string) => void;
  caption?: boolean;
}) {
  return (
    <figure className="sb-figure">
      <div
        className={`sb-img${edit ? " pickable" : ""}${photo.url ? "" : " empty"}`}
        {...(edit
          ? {
              role: "button",
              tabIndex: 0,
              "aria-label": photo.url ? "Replace photo" : "Add photo",
              onClick: onPick,
              onKeyDown: (e: KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onPick();
                }
              },
            }
          : {})}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- printed as-is; next/image would lazy-load past the print */}
        {photo.url && <img src={full || photo.url.startsWith("/") ? photo.url : menuPhoto(photo.url)} alt={photo.caption} />}
      </div>
      {caption && <Ed edit={edit} as="figcaption" className="sb-cap" value={photo.caption} onChange={onCaption} label="Caption" />}
    </figure>
  );
}

/**
 * The Story menu book: a cover, then the pages of the config in order, each
 * with its categories' products and prices. `edit` turns it into the canvas.
 */
export function StoryBook({
  data,
  story,
  photos,
  full,
  preview = false,
  before,
  edit,
}: {
  data: StoryBookData;
  story: StoryConfig;
  photos: boolean;
  full: boolean;
  preview?: boolean;
  before?: ReactNode;
  edit?: StoryEdit;
}) {
  const e = !!edit;
  const update = edit?.update ?? (() => {});
  const groups = new Map(data.book.flatMap(({ section, groups }) => groups.map((g) => [groupKey(section, g.title), g] as const)));
  const setPage = (id: string, patch: Partial<StoryPage>) =>
    update((s) => ({
      ...s,
      pages: s.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  const setGroup = (key: string, patch: { title?: string; note?: string }) =>
    update((s) => ({
      ...s,
      groups: { ...s.groups, [key]: { ...s.groups[key], ...patch } },
    }));
  // The book's wording for a description; the product's own (or nothing) goes back to following the product.
  const setItemText = (id: string, own: string | null, text: string) =>
    update((s) => ({
      ...s,
      items: { ...s.items, [id]: { ...s.items[id], text: text && text !== (own ?? "").trim() ? text : undefined } },
    }));
  const setCover = (patch: Partial<StoryConfig["cover"]>) => update((s) => ({ ...s, cover: { ...s.cover, ...patch } }));
  const setFooter = (footer: string) => update((s) => ({ ...s, footer }));
  const month = data.today.toUpperCase();
  const brand = data.brand.name;
  const pages = e ? story.pages : story.pages.filter((p) => !p.hidden);
  let shown = 1;
  const fontsHref = storyFontsHref(story.fonts);
  const vars = storyFontVars(story.fonts);
  const fontStyle = {
    ...(vars.serif ? { "--serif": vars.serif } : {}),
    ...(vars.sans ? { "--sans": vars.sans } : {}),
  } as CSSProperties;

  const footer = (n: number | null) => (
    <footer className="sb-foot">
      <span>
        {month}
        {(story.footer || e) && <>&nbsp;&nbsp;/&nbsp;&nbsp;</>}
        <Ed edit={e} as="span" className="sb-foot-text" value={story.footer} onChange={setFooter} label="Footer" />
      </span>
      <span className="sb-num">{n == null ? "" : String(n).padStart(2, "0")}</span>
    </footer>
  );

  return (
    <div className={`story-book${preview ? " preview" : ""}${e ? " editing" : ""}`} style={fontStyle}>
      {/* Exception to "no hand-written CSS": an A4 print layout needs @page and print rules. */}
      <style>{STORY_CSS}</style>
      {/* The book's Google fonts (hoisted into <head> by React). */}
      {fontsHref && <link rel="stylesheet" href={fontsHref} precedence="default" />}
      {before}

      {edit?.coverTools && (
        <div className="sb-tools" data-no-print>
          {edit.coverTools}
        </div>
      )}
      <section className="sb-sheet sb-cover">
        {/* eslint-disable-next-line @next/next/no-img-element -- printed as-is */}
        {data.coverLogo ? <img src={data.coverLogo} alt={brand || "Logo"} className="sb-logo" /> : <p className="sb-brandname">{brand}</p>}
        <Ed edit={e} as="h1" className="sb-cover-title" value={story.cover.title} onChange={(title) => setCover({ title })} label="Title" />
        <Ed edit={e} className="sb-tagline" value={story.cover.tagline} onChange={(tagline) => setCover({ tagline })} label="Tagline" />
        {photos && (story.cover.image || e) && (
          <div className="sb-hero">
            <Photo
              photo={{ url: story.cover.image, caption: "" }}
              full={full}
              edit={e}
              caption={false}
              onPick={() => edit?.pickPhoto("cover", 0)}
              onCaption={() => {}}
            />
          </div>
        )}
        <Ed edit={e} as="h2" className="sb-cover-heading" value={story.cover.heading} onChange={(heading) => setCover({ heading })} label="Heading" />
        <Ed edit={e} className="sb-cover-text" value={story.cover.text} onChange={(text) => setCover({ text })} multiline label="Your story" />
        <div className="sb-cover-foot">{month}&nbsp;&nbsp;/&nbsp;&nbsp;Menu</div>
      </section>

      {pages.map((page, i) => {
        const n = page.hidden ? null : ++shown;
        const list = page.groups.map((k) => ({ key: k, g: groups.get(k) })).filter((x) => x.g);
        const pics = photos ? page.photos : [];
        const feature = pics.length === 1;
        const pick = (index: number) => edit?.pickPhoto(page.id, index);
        const setPhoto = (index: number, patch: Partial<StoryPhoto>) =>
          setPage(page.id, {
            photos: page.photos.map((p, j) => (j === index ? { ...p, ...patch } : p)),
          });
        const asides = (
          <div className="sb-asides">
            {page.asides.map((a, j) => {
              const setAside = (patch: Partial<typeof a>) =>
                setPage(page.id, {
                  asides: page.asides.map((x, k) => (k === j ? { ...x, ...patch } : x)),
                });
              return (
                <div key={j}>
                  <Ed edit={e} as="h3" className="sb-aside-title" value={a.title} onChange={(title) => setAside({ title })} label="Heading" />
                  <Ed edit={e} className="sb-aside-text" value={a.text} onChange={(text) => setAside({ text })} multiline label="Text" />
                </div>
              );
            })}
          </div>
        );
        return (
          <div key={page.id} style={{ display: "contents" }}>
            {edit && (
              <div className="sb-tools" data-no-print>
                {edit.tools(page, i, n)}
              </div>
            )}
            <section className={`sb-sheet${page.hidden ? " is-hidden" : ""}`}>
              <header className="sb-head">
                <span className="sb-brand">{brand}</span>
                <Ed edit={e} as="span" className="sb-kicker" value={page.kicker} onChange={(kicker) => setPage(page.id, { kicker })} label="Label" />
              </header>
              <Ed edit={e} as="h2" className="sb-title" value={page.title} onChange={(title) => setPage(page.id, { title })} label="Page title" />
              <Ed edit={e} className="sb-intro" value={page.intro} onChange={(intro) => setPage(page.id, { intro })} multiline label="Intro" />

              {feature ? (
                <div className={`sb-feature${list.length ? "" : " tall"}`}>
                  <Photo photo={pics[0]} full={full} edit={e} onPick={() => pick(0)} onCaption={(caption) => setPhoto(0, { caption })} />
                  {asides}
                </div>
              ) : (
                pics.length > 1 && (
                  <div className={`sb-photos n${pics.length}`}>
                    {pics.map((ph, j) => (
                      <Photo key={j} photo={ph} full={full} edit={e} onPick={() => pick(j)} onCaption={(caption) => setPhoto(j, { caption })} />
                    ))}
                  </div>
                )
              )}

              {!feature && page.asides.length > 0 && <div className="sb-asides-row">{asides}</div>}

              {list.length > 0 && (
                <div className={`sb-groups ${list.length > 1 ? "cols" : "single"}`}>
                  {list.map(({ key, g }) => {
                    const t = story.groups[key] ?? {};
                    return (
                      <div key={key} className="sb-group">
                        <Ed
                          edit={e}
                          as="h3"
                          className="sb-group-title"
                          value={t.title ?? g!.title}
                          onChange={(title) => setGroup(key, { title })}
                          label="Category title"
                        />
                        <Ed edit={e} className="sb-note" value={t.note ?? ""} onChange={(note) => setGroup(key, { note })} label="Category note" />
                        {g!.products.map((p) => {
                          const it = story.items[p.id];
                          const desc = it?.desc ? (it.text ?? p.description ?? "").trim() : "";
                          return (
                            <div key={p.id} className="sb-item">
                              {edit && (
                                <span className="sb-item-tools" data-no-print>
                                  {edit.itemTools(p.id, !!it?.desc)}
                                </span>
                              )}
                              <span>
                                <span className="sb-name">{p.name}</span>
                                {p.variants.length > 0 && <span className="sb-opts">{variantLine(p, formatK)}</span>}
                                {it?.desc && (
                                  <Ed
                                    edit={e}
                                    as="span"
                                    className="sb-desc"
                                    value={desc}
                                    onChange={(text) => setItemText(p.id, p.description, text)}
                                    multiline
                                    label="Description"
                                  />
                                )}
                              </span>
                              {priceLabel(p, formatK) && <span className="sb-price">{priceLabel(p, formatK)}</span>}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="sb-grow" />
              {(page.quote || page.quoteNote) && (
                <div className="sb-quote">
                  <Ed edit={e} className="sb-quote-text" value={page.quote} onChange={(quote) => setPage(page.id, { quote })} label="Closing line" />
                  <Ed
                    edit={e}
                    className="sb-quote-note"
                    value={page.quoteNote}
                    onChange={(quoteNote) => setPage(page.id, { quoteNote })}
                    multiline
                    label="Note"
                  />
                </div>
              )}
              {footer(n)}
            </section>
          </div>
        );
      })}
      {edit?.end && (
        <div className="sb-tools" data-no-print>
          {edit.end}
        </div>
      )}
    </div>
  );
}
