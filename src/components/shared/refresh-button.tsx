"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/pixel";

/** Title-bar "Refresh": re-runs the server page's queries. */
export function RefreshButton() {
  const router = useRouter();
  return (
    <Button variant="secondary" onClick={() => router.refresh()}>
      Refresh
    </Button>
  );
}
