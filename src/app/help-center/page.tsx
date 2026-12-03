import { Suspense } from "react";
import { loadHelpArticles } from "@/content/help/load";
import { HelpHub } from "@/components/help/help-center";

// Built once from the Markdown in src/content/help; the language switch is client-side.
export const dynamic = "force-static";

export default function HelpCenterPage() {
  return (
    <Suspense fallback={null}>
      <HelpHub articles={loadHelpArticles()} />
    </Suspense>
  );
}
