import { Suspense } from "react";
import type { Metadata } from "next";
import { loadHelpArticles } from "@/content/help/load";
import { HelpArticleView } from "@/components/help/help-center";

export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return loadHelpArticles().map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = loadHelpArticles().find((a) => a.slug === slug);
  if (!article) return { title: "Article not found - Superp Help Center" };
  return { title: `${article.text.en.title} - Superp Help Center`, description: article.text.en.description };
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // The whole set goes to the page: the sidebar lists every article and the
  // related links need their titles. Bodies of other articles are dropped.
  const articles = loadHelpArticles().map((a) =>
    a.slug === slug ? a : { ...a, text: { en: { ...a.text.en, body: "" }, id: { ...a.text.id, body: "" } } },
  );
  return (
    <Suspense fallback={null}>
      <HelpArticleView articles={articles} slug={slug} />
    </Suspense>
  );
}
