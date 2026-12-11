"use client";

import {
  createElement,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  addonLine,
  formatK,
  menuPhoto,
  priceLabel,
  variantLine,
} from "./format";
import { storyFontsHref, storyFontVars } from "./story";
import {
  fillTokens,
  groupKey,
  toneColor,
  type Block,
  type Book,
  type BookItem,
  type BookPage,
  type ImageRatio,
  type Slot,
} from "./book";

/*
 * Exception to "no hand-written CSS": an A4 print layout needs @page and print
 * rules. The book's colors come from its theme as CSS variables; the muted
 * text, rules and photo background are mixed from ink and paper. In edit mode
 * (the canvas) texts and photos show what can be clicked.
 */
const BOOK_CSS = `
  @page { size: A4; margin: 0; }
  .story-book { --serif: Georgia, "Times New Roman", serif; --sans: var(--mp-fonts-body, system-ui);
    --muted: color-mix(in srgb, var(--ink) 62%, var(--paper)); --rule: color-mix(in srgb, var(--ink) 16%, var(--paper));
    --photo-bg: color-mix(in srgb, var(--ink) 9%, var(--paper));
    background: #e9e4da; color: var(--ink); font-family: var(--sans); min-height: 100vh; flex-shrink: 0; padding: 24px 0 64px;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .story-book.preview { min-height: 0; padding: 24px; border-radius: var(--pxl-radius-xl); overflow-x: auto; }
  .story-book .sb-sheet { width: 210mm; min-height: 297mm; margin: 0 auto 24px; background: var(--paper); padding: 14mm 14mm 11mm; box-sizing: border-box;
    display: flex; flex-direction: column; box-shadow: 0 1px 4px rgba(0,0,0,.08); position: relative; }
  .story-book .sb-sheet:last-child { margin-bottom: 0; }
  .story-book .sb-sheet.is-hidden { opacity: .45; }
  .story-book .bk-flow { flex: 1; display: flex; flex-direction: column; min-height: 0; }
  .story-book .bk-b { min-width: 0; }
  .story-book .bk-fill { flex: 1; min-height: 16px; }
  .story-book .bk-text { margin: 0; white-space: pre-line; overflow-wrap: anywhere; }

  .story-book .sb-head { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding-bottom: 9px; border-bottom: 1px solid var(--rule);
    font-size: 9.5px; text-transform: uppercase; color: var(--muted); }
  .story-book .sb-brand { font-weight: 700; letter-spacing: .3em; color: var(--olive); }
  .story-book .sb-logo { height: auto; display: block; }
  .story-book .sb-brandname { font-family: var(--serif); font-size: 26px; margin: 0; }
  .story-book .sb-img { background: var(--photo-bg); overflow: hidden; position: relative; }
  .story-book .sb-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .story-book .sb-cap { font-size: 8px; color: var(--muted); margin-top: 4px; min-height: 1em; }
  .story-book .bk-cols { display: grid; }
  .story-book .bk-col { display: flex; flex-direction: column; min-width: 0; }
  .story-book .bk-rule { border: 0; border-top: 1px solid; margin: 0; }

  .story-book .sb-groups.cols { column-count: 2; column-gap: 28px; }
  .story-book .sb-group { break-inside: avoid; padding-top: 12px; }
  .story-book .sb-group-title { font-family: var(--serif); font-weight: 400; font-size: 25px; line-height: 1.2; color: var(--olive); margin: 0 0 6px; }
  .story-book .sb-note { font-size: 11px; line-height: 1.5; color: var(--muted); margin: 0 0 12px; }
  .story-book .sb-item { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: .32em 0; break-inside: avoid; }
  .story-book .sb-item.is-off { opacity: .35; }
  .story-book .sb-name { font-weight: 600; }
  .story-book .sb-price { font-weight: 400; white-space: nowrap; }
  .story-book .sb-opts { display: block; font-size: .76em; color: var(--muted); margin-top: 2px; }
  .story-book .sb-desc { display: block; font-size: .8em; line-height: 1.45; font-weight: 400; color: var(--muted); margin: 2px 0 0; white-space: pre-line; }
  .story-book .bk-product .sb-img { margin-bottom: 8px; }
  .story-book .bk-empty { border: 1px dashed var(--rule); color: var(--muted); font-size: 11px; padding: 12px; text-align: center; }

  .story-book .sb-foot { margin-top: 28px; padding-top: 10px; border-top: 1px solid var(--rule); display: flex; justify-content: space-between; gap: 16px;
    font-size: 9px; text-transform: uppercase; color: var(--muted); }
  .story-book .sb-num { font-weight: 700; color: var(--olive); }

  /* The canvas: what can be clicked shows on hover; an empty text keeps a box to click. */
  .story-book .sb-tools { width: 210mm; margin: 0 auto 8px; }
  .story-book .sb-between { width: 210mm; margin: -16px auto 8px; display: flex; justify-content: center; opacity: .55; transition: opacity .15s; }
  .story-book .sb-between:hover, .story-book .sb-between:focus-within { opacity: 1; }
  .story-book.editing [data-ed] { border-radius: 2px; outline: 1px dashed transparent; outline-offset: 2px; cursor: text; }
  .story-book.editing [data-ed]:hover { outline-color: #8a8fa8; }
  .story-book.editing [data-ed]:focus { outline: 2px solid #4b61dd; }
  .story-book.editing .ed-empty { min-height: 1.3em; min-width: 40px; outline-color: #b8b1a2; }
  .story-book.editing .sb-img.pickable { cursor: pointer; }
  .story-book.editing .sb-img.pickable::after { content: "Replace photo"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
    background: rgba(30, 30, 30, .45); color: #fff; font-size: 13px; font-weight: 600; opacity: 0; transition: opacity .15s; }
  .story-book.editing .sb-img.pickable.empty::after { content: "Add photo"; opacity: 1; background: transparent; color: var(--muted); }
  .story-book.editing .sb-img.pickable:hover::after, .story-book.editing .sb-img.pickable:focus-visible::after { opacity: 1; }
  .story-book.editing .bk-spacer { outline: 1px dashed var(--rule); outline-offset: -1px; display: flex; align-items: center; justify-content: center;
    color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
  .story-book.editing .bk-col { min-height: 48px; outline: 1px dashed var(--rule); outline-offset: 2px; }
  .story-book.editing .sb-item { position: relative; }
  .story-book.editing .sb-item-tools { position: absolute; right: 100%; top: 50%; transform: translateY(-50%); margin-right: 2px; opacity: 0; transition: opacity .15s;
    display: flex; background: var(--paper); border-radius: 6px; }
  .story-book.editing .sb-item:hover .sb-item-tools, .story-book.editing .sb-item-tools:focus-within { opacity: 1; }
  .story-book.editing .sb-sheet.is-active { box-shadow: 0 0 0 2px #4b61dd55, 0 1px 4px rgba(0,0,0,.08); }
  .story-book.editing .sb-sheet.is-over { box-shadow: 0 0 0 2px #d9480f, 0 1px 4px rgba(0,0,0,.08); }

  @media print {
    html, body { background: var(--paper, #f7f3ec) !important; }
    .story-book { background: var(--paper); padding: 0; min-height: 0; }
    .story-book .sb-sheet { margin: 0; box-shadow: none; min-height: 296mm; break-after: page; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
    .story-book .sb-sheet:last-child { break-after: auto; }
    .story-book [data-no-print] { display: none !important; }
  }
`;

/** The products as the book reads them. */
export type BookProduct = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  sell_price: number | null;
  variant_price_each: boolean | null;
  variants: { id: string; label: string; price: number | null }[];
  addons: { name: string; price: number }[];
};

export type BookViewData = {
  book: {
    section: string;
    groups: { title: string; products: BookProduct[] }[];
  }[];
  today: string;
  brand: { name: string; logoUrl: string | null };
  coverLogo: string | null;
  address?: string | null;
};

/**
 * Editing on the canvas. The editor owns selection and drag and drop: it
 * wraps each list of blocks (`list`) and each block (`frame`); the book only
 * lays them out.
 */
export type BookEdit = {
  update: (fn: (b: Book) => Book) => void;
  pickPhoto: (blockId: string) => void;
  list: (
    slot: Slot,
    blocks: Block[],
    render: (b: Block) => ReactNode,
  ) => ReactNode;
  pageTools: (
    page: BookPage,
    index: number,
    number: number | null,
  ) => ReactNode;
  itemTools: (productId: string, item: BookItem | undefined) => ReactNode;
  activePage: string | null;
  overflowing: Set<string>;
  /** A control that adds a page at this index, shown between pages. */
  addPage: (at: number) => ReactNode;
  sheetRef: (pageId: string) => (el: HTMLElement | null) => void;
  onSheetClick: (pageId: string) => void;
};

const RATIO: Record<ImageRatio, string> = {
  "16:7": "16 / 7",
  "16:9": "16 / 9",
  "4:3": "4 / 3",
  "6:5": "6 / 5",
  "1:1": "1 / 1",
  "4:5": "4 / 5",
  "3:4": "3 / 4",
  "4:7": "4 / 7",
};

const justify = {
  left: "flex-start",
  center: "center",
  right: "flex-end",
} as const;

/**
 * A text on the page. On the canvas it's typed into in place; on blur the
 * change is kept (Enter ends a one-line text). Empty: hidden when shown, an
 * empty box to click on the canvas.
 */
export function Ed({
  edit,
  value,
  onChange,
  as = "p",
  className,
  multiline = false,
  label,
  style,
  shown,
}: {
  edit: boolean;
  value: string;
  onChange: (v: string) => void;
  as?: "p" | "h1" | "h2" | "h3" | "div" | "span" | "figcaption";
  className: string;
  multiline?: boolean;
  label: string;
  style?: CSSProperties;
  /** What's shown when not editing (the text with its tokens filled in). */
  shown?: string;
}) {
  if (!edit) {
    const v = shown ?? value;
    return v ? createElement(as, { className, style }, v) : null;
  }
  return createElement(
    as,
    {
      key: value,
      className: value ? className : `${className} ed-empty`,
      style,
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
          .replace(/ /g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (v !== value) onChange(v);
      },
    },
    value,
  );
}

/**
 * The Story menu book: its pages in order, each with its blocks in a flow,
 * the header (brand, page label) and the footer (month, page number).
 * `edit` turns it into the canvas.
 */
export function BookView({
  data,
  book,
  photos,
  full,
  preview = false,
  before,
  edit,
}: {
  data: BookViewData;
  book: Book;
  photos: boolean;
  full: boolean;
  preview?: boolean;
  before?: ReactNode;
  edit?: BookEdit;
}) {
  const e = !!edit;
  const update = edit?.update ?? (() => {});
  const groups = new Map(
    data.book.flatMap(({ section, groups }) =>
      groups.map((g) => [groupKey(section, g.title), g] as const),
    ),
  );
  const products = new Map(
    data.book.flatMap((s) =>
      s.groups.flatMap((g) => g.products.map((p) => [p.id, p] as const)),
    ),
  );
  const month = data.today.toUpperCase();
  const brand = data.brand.name;
  const tokens = {
    month: data.today,
    brand,
    address: data.address?.trim() ?? "",
  };
  const pages = e ? book.pages : book.pages.filter((p) => !p.hidden);
  const fontsHref = storyFontsHref(book.theme.fonts);
  const vars = storyFontVars(book.theme.fonts);
  const style = {
    "--paper": book.theme.paper,
    "--ink": book.theme.ink,
    "--olive": book.theme.accent,
    ...(vars.serif ? { "--serif": vars.serif } : {}),
    ...(vars.sans ? { "--sans": vars.sans } : {}),
  } as CSSProperties;

  const set = (id: string, patch: Record<string, unknown>) =>
    update((b) => ({
      ...b,
      pages: b.pages.map((p) => ({
        ...p,
        blocks: patchIn(p.blocks, id, patch),
      })),
    }));
  const setPage = (id: string, patch: Partial<BookPage>) =>
    update((b) => ({
      ...b,
      pages: b.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  const setGroup = (key: string, patch: { title?: string; note?: string }) =>
    update((b) => ({
      ...b,
      groups: { ...b.groups, [key]: { ...b.groups[key], ...patch } },
    }));
  // The book's wording for a description; the product's own (or nothing) goes back to following the product.
  const setItemText = (id: string, own: string | null, text: string) =>
    update((b) => ({
      ...b,
      items: {
        ...b.items,
        [id]: {
          ...b.items[id],
          text: text && text !== (own ?? "").trim() ? text : undefined,
        },
      },
    }));

  const photo = (
    url: string | null,
    alt: string,
    ratio: ImageRatio,
    onPick?: () => void,
  ) => (
    <div
      className={`sb-img${onPick ? " pickable" : ""}${url ? "" : " empty"}`}
      style={{ aspectRatio: RATIO[ratio] }}
      {...(onPick
        ? {
            role: "button",
            tabIndex: 0,
            "aria-label": url ? "Replace photo" : "Add photo",
            onClick: (ev: React.MouseEvent) => {
              ev.stopPropagation();
              onPick();
            },
            onKeyDown: (ev: KeyboardEvent) => {
              if (ev.key === "Enter" || ev.key === " ") {
                ev.preventDefault();
                onPick();
              }
            },
          }
        : {})}
    >
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- printed as-is; next/image would lazy-load past the print
        <img
          src={full || url.startsWith("/") ? url : menuPhoto(url)}
          alt={alt}
        />
      )}
    </div>
  );

  function renderBlock(b: Block, pageId: string): ReactNode {
    const wrap = (node: ReactNode, extra?: CSSProperties) =>
      node == null ? null : (
        <div
          className="bk-b"
          style={{
            marginTop: "above" in b ? b.above : 0,
            marginBottom: "below" in b ? b.below : 0,
            ...extra,
          }}
        >
          {node}
        </div>
      );
    switch (b.type) {
      case "text":
        return wrap(
          <Ed
            edit={e}
            as="div"
            className="bk-text"
            value={b.text}
            shown={fillTokens(b.text, tokens)}
            onChange={(text) => set(b.id, { text })}
            multiline
            label="Text"
            style={{
              fontFamily: b.font === "heading" ? "var(--serif)" : "var(--sans)",
              fontSize: b.size,
              fontWeight: b.weight,
              fontStyle: b.italic ? "italic" : undefined,
              textTransform: b.upper ? "uppercase" : undefined,
              letterSpacing: b.upper ? ".03em" : undefined,
              lineHeight: b.font === "heading" ? 1.2 : 1.6,
              color: toneColor(b.tone),
              textAlign: b.align,
            }}
          />,
        );
      case "image": {
        if (!photos || (!e && !b.url)) return null;
        return wrap(
          <div style={{ display: "flex", justifyContent: justify[b.align] }}>
            <figure style={{ margin: 0, width: `${b.width}%` }}>
              {photo(
                b.url,
                b.caption,
                b.ratio,
                e ? () => edit!.pickPhoto(b.id) : undefined,
              )}
              {b.showCaption && (
                <Ed
                  edit={e}
                  as="figcaption"
                  className="sb-cap"
                  value={b.caption}
                  onChange={(caption) => set(b.id, { caption })}
                  label="Caption"
                />
              )}
            </figure>
          </div>,
        );
      }
      case "logo":
        return wrap(
          <div style={{ display: "flex", justifyContent: justify[b.align] }}>
            {data.coverLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- printed as-is
              <img
                src={data.coverLogo}
                alt={brand || "Logo"}
                className="sb-logo"
                style={{ width: b.width }}
              />
            ) : (
              <p className="sb-brandname">{brand}</p>
            )}
          </div>,
        );
      case "divider":
        return wrap(
          <hr
            className="bk-rule"
            style={{
              borderColor:
                b.tone === "muted" ? "var(--rule)" : toneColor(b.tone),
            }}
          />,
        );
      case "spacer":
        return b.fill ? (
          <div className="bk-b bk-fill bk-spacer">
            {e ? "Fill space" : null}
          </div>
        ) : (
          <div className="bk-b bk-spacer" style={{ height: b.height }}>
            {e && b.height >= 14 ? "Space" : null}
          </div>
        );
      case "product": {
        const p = b.productId ? products.get(b.productId) : undefined;
        if (!p)
          return e
            ? wrap(
                <div className="bk-empty">Pick a product for this block</div>,
              )
            : null;
        const price = b.showPrice ? priceLabel(p, formatK) : null;
        const it = book.items[p.id];
        const desc = (it?.text ?? p.description ?? "").trim();
        return wrap(
          <div
            className="bk-product"
            style={{ textAlign: b.align, fontSize: 13 }}
          >
            {photos && b.showPhoto && photo(p.image_url, p.name, b.ratio)}
            <div className="sb-name">
              {p.name}
              {price && <span className="sb-price">{`  ${price}`}</span>}
            </div>
            {b.showDescription && (
              <Ed
                edit={e}
                as="span"
                className="sb-desc"
                value={desc}
                onChange={(t) => setItemText(p.id, p.description, t)}
                multiline
                label="Description"
              />
            )}
          </div>,
        );
      }
      case "menu": {
        const list = b.groups
          .map((k) => ({ key: k, g: groups.get(k) }))
          .filter((x) => x.g);
        if (!list.length)
          return e
            ? wrap(
                <div className="bk-empty">
                  Choose the categories for this menu list
                </div>,
              )
            : null;
        return wrap(
          <div
            className={`sb-groups ${b.columns === 2 ? "cols" : "single"}`}
            style={{ fontSize: b.itemSize }}
          >
            {list.map(({ key, g }) => {
              const t = book.groups[key] ?? {};
              return (
                <div key={key} className="sb-group">
                  {b.showTitles && (
                    <Ed
                      edit={e}
                      as="h3"
                      className="sb-group-title"
                      value={t.title ?? g!.title}
                      onChange={(title) => setGroup(key, { title })}
                      label="Category title"
                    />
                  )}
                  {b.showNotes && (
                    <Ed
                      edit={e}
                      className="sb-note"
                      value={t.note ?? ""}
                      onChange={(note) => setGroup(key, { note })}
                      label="Category note"
                    />
                  )}
                  {g!.products.map((p) => {
                    const it = book.items[p.id];
                    if (it?.hidden && !e) return null;
                    const desc = it?.desc
                      ? (it.text ?? p.description ?? "").trim()
                      : "";
                    const price = b.showPrices ? priceLabel(p, formatK) : null;
                    return (
                      <div
                        key={p.id}
                        className={`sb-item${it?.hidden ? " is-off" : ""}`}
                      >
                        {edit && (
                          <span className="sb-item-tools" data-no-print>
                            {edit.itemTools(p.id, it)}
                          </span>
                        )}
                        <span>
                          <span className="sb-name">{p.name}</span>
                          {b.showVariants && p.variants.length > 0 && (
                            <span className="sb-opts">
                              {variantLine(p, formatK)}
                            </span>
                          )}
                          {b.showAddons && p.addons.length > 0 && (
                            <span className="sb-opts">
                              Add-ons: {addonLine(p, formatK)}
                            </span>
                          )}
                          {it?.desc && (
                            <Ed
                              edit={e}
                              as="span"
                              className="sb-desc"
                              value={desc}
                              onChange={(text) =>
                                setItemText(p.id, p.description, text)
                              }
                              multiline
                              label="Description"
                            />
                          )}
                        </span>
                        {price && <span className="sb-price">{price}</span>}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>,
        );
      }
      case "columns": {
        const fr = b.layout
          .split(":")
          .map((n) => `${n}fr`)
          .join(" ");
        return wrap(
          <div
            className="bk-cols"
            style={{
              gridTemplateColumns: fr,
              gap: b.gap,
              alignItems:
                b.valign === "top"
                  ? "start"
                  : b.valign === "bottom"
                    ? "end"
                    : "center",
            }}
          >
            {b.cols.map((col, i) => (
              <div key={i} className="bk-col">
                {list({ pageId, columnsId: b.id, col: i }, col)}
              </div>
            ))}
          </div>,
        );
      }
    }
  }

  function list(slot: Slot, blocks: Block[]) {
    const render = (b: Block) => renderBlock(b, slot.pageId);
    return edit
      ? edit.list(slot, blocks, render)
      : blocks.map((b) => <BlockKey key={b.id}>{render(b)}</BlockKey>);
  }

  let shown = 0;
  return (
    <div
      className={`story-book${preview ? " preview" : ""}${e ? " editing" : ""}`}
      style={style}
    >
      {/* Exception to "no hand-written CSS": an A4 print layout needs @page and print rules. */}
      <style>{BOOK_CSS}</style>
      {/* The book's Google fonts (hoisted into <head> by React). */}
      {fontsHref && (
        <link rel="stylesheet" href={fontsHref} precedence="default" />
      )}
      {before}

      {pages.map((page, i) => {
        const n = page.hidden ? null : ++shown;
        return (
          <div key={page.id} style={{ display: "contents" }}>
            {edit && (
              <div className="sb-tools" data-no-print>
                {edit.pageTools(page, i, n)}
              </div>
            )}
            <section
              ref={edit?.sheetRef(page.id)}
              className={`sb-sheet${page.hidden ? " is-hidden" : ""}${edit?.activePage === page.id ? " is-active" : ""}${edit?.overflowing.has(page.id) ? " is-over" : ""}`}
              onClick={edit ? () => edit.onSheetClick(page.id) : undefined}
            >
              {page.showHeader && (
                <header className="sb-head" style={{ marginBottom: 0 }}>
                  <span className="sb-brand">{brand}</span>
                  <Ed
                    edit={e}
                    as="span"
                    className="sb-kicker"
                    value={page.kicker}
                    onChange={(kicker) => setPage(page.id, { kicker })}
                    label="Label"
                  />
                </header>
              )}
              <div className="bk-flow">
                {list({ pageId: page.id }, page.blocks)}
              </div>
              {page.showFooter && (
                <footer className="sb-foot">
                  <span>
                    {month}
                    {(book.footer || e) && <>&nbsp;&nbsp;/&nbsp;&nbsp;</>}
                    <Ed
                      edit={e}
                      as="span"
                      className="sb-foot-text"
                      value={book.footer}
                      onChange={(footer) => update((b) => ({ ...b, footer }))}
                      label="Footer"
                    />
                  </span>
                  <span className="sb-num">
                    {n == null ? "" : String(n).padStart(2, "0")}
                  </span>
                </footer>
              )}
            </section>
            {edit && i < pages.length - 1 && (
              <div className="sb-between" data-no-print>
                {edit.addPage(i + 1)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function BlockKey({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** A block list with one block's fields changed (columns' blocks too). */
function patchIn(
  list: Block[],
  id: string,
  patch: Record<string, unknown>,
): Block[] {
  return list.map((b) =>
    b.id === id
      ? ({ ...b, ...patch } as Block)
      : b.type === "columns"
        ? { ...b, cols: b.cols.map((c) => patchIn(c, id, patch)) }
        : b,
  );
}
