import { PageSkeleton } from "@/pixel";

// Shown instantly on navigation to any (app) route while the server renders:
// the Page's title bar and a three-row table skeleton (rule/loading-skeleton).
export default function Loading() {
  return <PageSkeleton />;
}
