"use client";

import { usePathname } from "next/navigation";
import { Button, EmptyState, Page } from "@/pixel";
import { isMigratedRoute } from "@/components/shell/migrated-routes";

// notFound() anywhere in the back office. Pixel routes own their title bar and
// stage (Page); on the others the shell already provides the stage.
export default function NotFound() {
  const pathname = usePathname();
  const body = (
    <EmptyState
      title="Page not found"
      description="It may have been deleted, or the link is wrong."
      action={
        <Button variant="secondary" href="/">
          Go to home
        </Button>
      }
    />
  );
  return isMigratedRoute(pathname) ? <Page title="Not found">{body}</Page> : body;
}
