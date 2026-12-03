import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { HELP_ARTICLES, type HelpArticle, type HelpArticleText, type HelpLocale } from "./index";

const DIR = path.join(process.cwd(), "src/content/help");

/** `--- title: … description: … ---` at the top of an article file. */
function parse(raw: string): HelpArticleText {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(raw);
  const meta: Record<string, string> = {};
  if (match) {
    for (const line of match[1].split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    }
  }
  const body = (match ? raw.slice(match[0].length) : raw).trim();
  const heading = /^# (.+)$/m.exec(body)?.[1]?.trim();
  return { title: meta.title || heading || "", description: meta.description || "", body };
}

function read(slug: string, locale: HelpLocale): HelpArticleText | null {
  const file = path.join(DIR, locale === "id" ? `${slug}.id.md` : `${slug}.md`);
  return existsSync(file) ? parse(readFileSync(file, "utf8")) : null;
}

let cache: HelpArticle[] | null = null;

/**
 * Every registered article that has its English file, with both languages
 * (Indonesian falls back to English until it is written). Read once per
 * build / server process; in development it is re-read on every call so an
 * edited article shows without a restart.
 */
export function loadHelpArticles(): HelpArticle[] {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const out: HelpArticle[] = [];
  for (const meta of HELP_ARTICLES) {
    const en = read(meta.slug, "en");
    if (!en) continue;
    out.push({ ...meta, text: { en, id: read(meta.slug, "id") ?? en } });
  }
  cache = out;
  return out;
}
