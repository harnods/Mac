"use client";

/* The public Help Center: /help-center and /help-center/<slug>.
 *
 * Ported from Mekari Envoy's Help Center (ai-gateway-fe HelpCenterPage.tsx) so
 * both look and behave the same: one hub, one article template.
 *
 * It renders outside the back-office shell and needs no session, so a cafe
 * owner can read it before they have an account. The articles are Markdown in
 * src/content/help, described by the registry in src/content/help/index.ts and
 * read on the server; this file only renders them.
 *
 * Language: English or Bahasa Indonesia, picked with the EN/ID switch in the
 * header. The choice lives in `?lang=id` (so a shared link opens in the same
 * language) and is remembered in this browser. */
import { isValidElement, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Input, SegmentedControl, SidebarNavLevel2 } from "@/pixel";
import { ArrowRight, ChevronRight, FileQuestion, Info, TriangleAlert } from "@/pixel/icons";
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from "@/pixel/data/pixelIconBase";
import {
  FIRST_TIME_PATH,
  HELP_CATEGORIES,
  POPULAR_SLUGS,
  formatHelpTimestamp,
  headingAnchor,
  helpBodyWithoutTitle,
  helpHeadings,
  searchHelpArticles,
  type HelpArticle,
  type HelpLocale,
} from "@/content/help";

const PRODUCT_NAME = "Superp";
const BASE = "/help-center";

/* Every string the page itself renders, per language. Article text is in the
   Markdown files; this is only the frame around it. */
const UI = {
  en: {
    helpCenter: "Help Center",
    heroTitle: "How can we help?",
    heroSubtitle:
      "Superp runs your cafe's back office: products, recipes and stock in Store, crew, attendance and payroll in HR, and an app your crew use every day.",
    search: "Search help articles",
    noMatch: (q: string) => `No articles match “${q}”`,
    noMatchCaption: "Try a shorter or different word, or browse the topics below.",
    resultCount: (n: number) => (n === 1 ? "1 article" : `${n} articles`),
    searchResults: "Search results",
    popular: "Popular articles",
    startHere: "New to Superp? Start here",
    browse: "Browse by topic",
    stillNeedHelp: "Still need help?",
    supportBefore: "Check ",
    supportTroubleshoot: "Troubleshooting",
    supportAnd: " and the ",
    supportFaq: "FAQ",
    supportAfter: ". For access questions, contact your account owner.",
    related: "Related articles",
    onThisPage: "On this page",
    notFoundTitle: "We couldn’t find this article",
    notFoundCaption: "It may have moved or been renamed. Search the Help Center or browse the topics.",
    notFoundAction: "Go to Help Center",
    breadcrumb: "Breadcrumb",
    language: "Language",
    signIn: "Sign in",
    calloutWarning: "Important",
    lastUpdated: "Last updated",
  },
  id: {
    helpCenter: "Pusat Bantuan",
    heroTitle: "Apa yang bisa kami bantu?",
    heroSubtitle:
      "Superp menjalankan back office cafe Anda: produk, resep, dan stok di Store, crew, kehadiran, dan penggajian di HR, serta aplikasi yang dipakai crew setiap hari.",
    search: "Cari artikel bantuan",
    noMatch: (q: string) => `Tidak ada artikel yang cocok dengan “${q}”`,
    noMatchCaption: "Coba kata yang lebih singkat atau berbeda, atau lihat topik di bawah.",
    resultCount: (n: number) => `${n} artikel`,
    searchResults: "Hasil pencarian",
    popular: "Artikel populer",
    startHere: "Baru di Superp? Mulai dari sini",
    browse: "Jelajahi berdasarkan topik",
    stillNeedHelp: "Masih butuh bantuan?",
    supportBefore: "Lihat ",
    supportTroubleshoot: "Atasi masalah",
    supportAnd: " dan ",
    supportFaq: "FAQ",
    supportAfter: ". Untuk pertanyaan akses, hubungi pemilik akun Anda.",
    related: "Artikel terkait",
    onThisPage: "Di halaman ini",
    notFoundTitle: "Artikel tidak ditemukan",
    notFoundCaption: "Artikel mungkin sudah dipindahkan atau diganti namanya. Cari di Pusat Bantuan atau lihat topik.",
    notFoundAction: "Buka Pusat Bantuan",
    breadcrumb: "Breadcrumb",
    language: "Bahasa",
    signIn: "Masuk",
    calloutWarning: "Penting",
    lastUpdated: "Terakhir diperbarui",
  },
} as const;

const LOCALE_KEY = "superp-help-locale";

function readStoredLocale(): HelpLocale | null {
  try {
    const v = window.localStorage.getItem(LOCALE_KEY);
    return v === "id" || v === "en" ? v : null;
  } catch {
    return null;
  }
}

/* The URL wins (a shared `?lang=id` link), then this browser's last choice. */
function useHelpLocale(): [HelpLocale, (next: HelpLocale) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [stored, setStored] = useState<HelpLocale | null>(null);
  // After mount, so the first render matches the server's.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setStored(readStoredLocale()), []);

  const fromUrl = params.get("lang");
  const locale: HelpLocale = fromUrl === "id" ? "id" : fromUrl === "en" ? "en" : (stored ?? "en");

  const setLocale = (next: HelpLocale) => {
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
    } catch {
      // Private mode or blocked storage: the URL still carries the choice.
    }
    setStored(next);
    const out = new URLSearchParams(params.toString());
    if (next === "id") out.set("lang", "id");
    else out.delete("lang");
    const qs = out.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return [locale, setLocale];
}

/** A Help Center path in the current language. */
function helpHref(path: string, locale: HelpLocale): string {
  return locale === "id" ? `${path}?lang=id` : path;
}

const articlePath = (slug: string, locale: HelpLocale) => helpHref(`${BASE}/${slug}`, locale);

function HelpFrame({
  locale,
  onLocale,
  wide = false,
  children,
}: {
  locale: HelpLocale;
  onLocale: (next: HelpLocale) => void;
  /** Full-bleed body (the article page: its sidebar sits on the left edge). */
  wide?: boolean;
  children: ReactNode;
}) {
  const ui = UI[locale];
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <main className={wide ? "help-page help-page--wide" : "help-page"}>
      <header className="help-page__header">
        <div className="help-page__header-inner">
          <Link href={helpHref(BASE, locale)} className="help-page__brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="help-page__logo" src="/superp-logo.svg" alt={PRODUCT_NAME} width={121} height={24} />
            <span className="help-page__brand-suffix">{ui.helpCenter}</span>
          </Link>
          <div className="help-page__lang">
            <SegmentedControl
              name="help-language"
              ariaLabel={ui.language}
              value={locale}
              onChange={(v) => onLocale(v === "id" ? "id" : "en")}
              options={[
                { value: "en", label: "EN" },
                { value: "id", label: "ID" },
              ]}
            />
          </div>
        </div>
      </header>
      {wide ? children : <div className="help-page__inner">{children}</div>}
      <footer className="help-page__footer">
        <div className="help-page__footer-inner">
          <span>
            © {new Date().getFullYear()} {PRODUCT_NAME}
          </span>
          <nav className="help-page__footer-links" aria-label={PRODUCT_NAME}>
            <Link href="/login">{ui.signIn}</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}

/* A Pixel icon from public/pixel-icons/, drawn as a CSS mask in currentColor. */
function PixelIcon({ name }: { name: string }) {
  const mask = `url(${PIXEL_ICON_BASE}/${name}-outline.svg?v=${PIXEL_ICON_VERSION})`;
  return <span className="help-icon" style={{ WebkitMaskImage: mask, maskImage: mask }} aria-hidden="true" />;
}

function ArticleCard({ article, locale, caption }: { article: HelpArticle; locale: HelpLocale; caption?: string }) {
  const t = article.text[locale];
  return (
    <Link href={articlePath(article.slug, locale)} className="skills-cell help-cell">
      <span className="skills-cell__head">
        <PixelIcon name={article.icon} />
        <span className="skills-cell__name">{t.title}</span>
      </span>
      <span className="skills-cell__desc">{caption ?? t.description}</span>
    </Link>
  );
}

function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="conn-clip">
      <div className="skills-grid">{children}</div>
    </div>
  );
}

function SearchResults({ articles, query, locale }: { articles: HelpArticle[]; query: string; locale: HelpLocale }) {
  const ui = UI[locale];
  const results = searchHelpArticles(articles, query, locale);

  if (results.length === 0) {
    return (
      <div className="help-empty" role="status">
        <FileQuestion className="help-empty__icon" aria-hidden="true" />
        <p className="help-empty__title">{ui.noMatch(query)}</p>
        <p className="help-empty__caption">{ui.noMatchCaption}</p>
      </div>
    );
  }

  return (
    <section aria-label={ui.searchResults} className="help-section">
      <p className="help-section__meta" role="status">
        {ui.resultCount(results.length)}
      </p>
      <CardGrid>
        {results.map((article) => (
          <ArticleCard key={article.id} article={article} locale={locale} />
        ))}
      </CardGrid>
    </section>
  );
}

export function HelpHub({ articles }: { articles: HelpArticle[] }) {
  const [locale, setLocale] = useHelpLocale();
  const ui = UI[locale];
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;

  const bySlug = useMemo(() => new Map(articles.map((a) => [a.slug, a])), [articles]);
  const popular = POPULAR_SLUGS.map((s) => bySlug.get(s)).filter((a): a is HelpArticle => !!a);
  const lastUpdated = articles.reduce((latest, a) => (a.updatedAt > latest ? a.updatedAt : latest), "");

  return (
    <HelpFrame locale={locale} onLocale={setLocale}>
      <section className="help-hero">
        <h1 className="help-hero__title">{ui.heroTitle}</h1>
        <p className="help-hero__subtitle">{ui.heroSubtitle}</p>
        {lastUpdated && (
          <p className="help-updated">
            {ui.lastUpdated} {formatHelpTimestamp(lastUpdated, locale)}
          </p>
        )}
        <div className="help-hero__search">
          <Input
            variant="search"
            aria-label={ui.search}
            placeholder={ui.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
            isFullWidth
          />
        </div>
      </section>

      {searching ? (
        <SearchResults articles={articles} query={query.trim()} locale={locale} />
      ) : (
        <>
          {popular.length > 0 && (
            <section className="help-section" aria-labelledby="help-popular">
              <h2 id="help-popular" className="help-section__title">
                {ui.popular}
              </h2>
              <CardGrid>
                {popular.map((article) => (
                  <ArticleCard key={article.id} article={article} locale={locale} />
                ))}
              </CardGrid>
            </section>
          )}

          <section className="help-section" aria-labelledby="help-new">
            <h2 id="help-new" className="help-section__title">
              {ui.startHere}
            </h2>
            <CardGrid>
              {FIRST_TIME_PATH.map(({ slug, step }) => {
                const article = bySlug.get(slug);
                if (!article) return null;
                return <ArticleCard key={slug} article={article} locale={locale} caption={step[locale]} />;
              })}
            </CardGrid>
          </section>

          <section className="help-section" aria-labelledby="help-topics">
            <h2 id="help-topics" className="help-section__title">
              {ui.browse}
            </h2>
            <CardGrid>
              {HELP_CATEGORIES.map((category) => {
                const inCategory = articles.filter((a) => a.category === category.id);
                if (inCategory.length === 0) return null;
                return (
                  <div key={category.id} className="help-topic">
                    <h3 className="help-topic__title">
                      <PixelIcon name={category.icon} />
                      {category.title[locale]}
                    </h3>
                    <p className="help-topic__description">{category.description[locale]}</p>
                    <ul className="help-topic__links">
                      {inCategory.map((article) => (
                        <li key={article.id}>
                          <Link href={articlePath(article.slug, locale)}>{article.text[locale].title}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </CardGrid>
          </section>
        </>
      )}

      <section className="help-support" aria-labelledby="help-support">
        <h2 id="help-support" className="help-support__title">
          {ui.stillNeedHelp}
        </h2>
        <p className="help-support__caption">
          {ui.supportBefore}
          <Link href={articlePath("troubleshooting", locale)}>{ui.supportTroubleshoot}</Link>
          {ui.supportAnd}
          <Link href={articlePath("faq", locale)}>{ui.supportFaq}</Link>
          {ui.supportAfter}
        </p>
      </section>
    </HelpFrame>
  );
}

/* Callouts are written in Markdown as a blockquote whose first word is bold:
   `> **Tip:** …` / `> **Important:** …` (in Indonesian `**Tips:**` /
   `**Penting:**`). An Important/Penting callout is the warning style;
   everything else is a note. */
function calloutTone(children: ReactNode): "note" | "warning" {
  const text = flatten(children).trim();
  return text.startsWith(UI.en.calloutWarning) || text.startsWith(UI.id.calloutWarning) ? "warning" : "note";
}

function flatten(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flatten).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return flatten(node.props.children);
  return "";
}

/* Internal links in an article (`/help-center/<slug>`) keep the reader's language. */
function markdownComponents(locale: HelpLocale): Components {
  return {
    h2: ({ children }) => <h2 id={headingAnchor(flatten(children))}>{children}</h2>,
    // Screenshots and GIFs live in public/help-media/ and are written in the
    // article as `![alt text](/help-media/<slug>-01-name.png)`. Lazy, because an
    // article can hold several and most sit below the fold.
    img: ({ src, alt }) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="help-media" src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" />
    ),
    blockquote: ({ children }) => {
      const tone = calloutTone(children);
      const Icon = tone === "warning" ? TriangleAlert : Info;
      return (
        <aside className={`help-callout help-callout--${tone}`}>
          <Icon className="help-callout__icon" size={18} aria-hidden="true" />
          <div className="help-callout__body">{children}</div>
        </aside>
      );
    },
    a: ({ href = "", children }) =>
      href.startsWith("/") ? (
        <Link href={href.startsWith(BASE) ? helpHref(href, locale) : href}>{children}</Link>
      ) : (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      ),
  };
}

/* Every category and its articles, so a reader can move between topics
   without going back to the hub. */
function HelpSidebar({ articles, locale, activeId }: { articles: HelpArticle[]; locale: HelpLocale; activeId: string }) {
  const router = useRouter();
  const items = HELP_CATEGORIES.map((category) => ({
    id: `cat:${category.id}`,
    label: category.title[locale],
    children: articles
      .filter((a) => a.category === category.id)
      .map((a) => ({ id: articlePath(a.slug, locale), label: a.text[locale].title })),
  })).filter((c) => c.children.length > 0);

  return (
    <aside className="help-sidebar">
      <SidebarNavLevel2
        title={UI[locale].helpCenter}
        items={items}
        activeId={activeId}
        getHref={(id) => (id.startsWith("/") ? id : undefined)}
        onSelect={(id) => {
          if (id.startsWith("/")) router.push(id);
        }}
        className="help-sidebar__nav"
      />
    </aside>
  );
}

export function HelpArticleView({ articles, slug }: { articles: HelpArticle[]; slug: string }) {
  const [locale, setLocale] = useHelpLocale();
  const ui = UI[locale];
  const article = articles.find((a) => a.slug === slug);
  const components = useMemo(() => markdownComponents(locale), [locale]);
  const text = article?.text[locale];
  const body = text?.body ?? "";
  const headings = helpHeadings(body);

  // A new article starts at the top. The page is its own scroll container.
  useEffect(() => {
    if (window.location.hash) return;
    const page = document.querySelector(".help-page");
    if (page) page.scrollTop = 0;
  }, [slug]);

  if (!article || !text) {
    return (
      <HelpFrame locale={locale} onLocale={setLocale}>
        <div className="help-empty">
          <FileQuestion className="help-empty__icon" aria-hidden="true" />
          <h1 className="help-empty__title">{ui.notFoundTitle}</h1>
          <p className="help-empty__caption">{ui.notFoundCaption}</p>
          <Link href={helpHref(BASE, locale)} className="help-empty__action">
            {ui.notFoundAction}
          </Link>
        </div>
      </HelpFrame>
    );
  }

  const category = HELP_CATEGORIES.find((c) => c.id === article.category);
  const related = article.related
    .map((s) => articles.find((a) => a.slug === s))
    .filter((a): a is HelpArticle => !!a);

  return (
    <HelpFrame locale={locale} onLocale={setLocale} wide>
      <div className="help-article">
        <HelpSidebar articles={articles} locale={locale} activeId={articlePath(article.slug, locale)} />

        <div className="help-article__content">
          <article className="help-article__main">
            <nav className="help-breadcrumb" aria-label={ui.breadcrumb}>
              <Link href={helpHref(BASE, locale)}>{ui.helpCenter}</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span>{category?.title[locale]}</span>
            </nav>

            <h1 className="help-article__title">{text.title}</h1>
            <p className="help-updated">
              {ui.lastUpdated} {formatHelpTimestamp(article.updatedAt, locale)}
            </p>
            <p className="help-article__lede">{text.description}</p>
            <div className="help-article__body prose">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                {helpBodyWithoutTitle(text.body)}
              </ReactMarkdown>
            </div>

            {related.length > 0 && (
              <section className="help-related" aria-labelledby="help-related">
                <h2 id="help-related" className="help-related__title">
                  {ui.related}
                </h2>
                <ul className="help-related__list">
                  {related.map((r) => (
                    <li key={r.id}>
                      <Link href={articlePath(r.slug, locale)} className="help-related__link">
                        {r.text[locale].title}
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          {headings.length > 1 && (
            <nav className="help-toc" aria-label={ui.onThisPage}>
              <p className="help-toc__title">{ui.onThisPage}</p>
              <ul className="help-toc__list">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`}>{h.text}</a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </div>
    </HelpFrame>
  );
}
