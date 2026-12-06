"use client";

import { Button, toast } from "@/pixel";

/**
 * The public menu's bottom bar, always in reach: Share (the phone's share
 * sheet, else the link is copied) and Save as PDF (the A4 book in a new tab,
 * which opens the print dialog).
 */
export function PublicMenuBar({ slug, title }: { slug: string; title: string }) {
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // Closed the share sheet: nothing to do.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  }
  return (
    <div className="m-bottom">
      <Button variant="secondary" onClick={share}>
        Share
      </Button>
      <Button onClick={() => window.open(`/menu/${slug}/pdf?print=1`, "_blank", "noopener")}>Save as PDF</Button>
    </div>
  );
}
