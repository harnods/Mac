"use client";

import { useRouter } from "next/navigation";
import { Button, SegmentedControl, toast } from "@/pixel";

/**
 * The public menu's bar: with photos or text only, Share (the phone's share
 * sheet, else the link is copied) and PDF (the A4 book in a new tab, which
 * opens the print dialog: pick "Save as PDF").
 */
export function PublicMenuBar({ slug, photos, title }: { slug: string; photos: boolean; title: string }) {
  const router = useRouter();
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
  const pdf = () => window.open(`/menu/${slug}/pdf?print=1${photos ? "" : "&photos=off"}`, "_blank", "noopener");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
      <SegmentedControl
        name="menu-variant"
        ariaLabel="Variant"
        value={photos ? "on" : "off"}
        onChange={(v) => router.replace(v === "on" ? `/menu/${slug}` : `/menu/${slug}?photos=off`, { scroll: false })}
        options={[
          { value: "on", label: "Photos" },
          { value: "off", label: "Text only" },
        ]}
      />
      <span style={{ marginLeft: "auto", display: "flex", gap: "var(--mp-spacing-2)" }}>
        <Button variant="secondary" onClick={share}>
          Share
        </Button>
        <Button variant="secondary" onClick={pdf}>
          PDF
        </Button>
      </span>
    </div>
  );
}
