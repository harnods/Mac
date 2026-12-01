"use client";

import { usePathname } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { isMigratedRoute } from "@/components/shell/migrated-routes";

// Shown instantly on navigation to any (app) route while the server renders.
// Turns a frozen "click and wait" into an immediate skeleton response.
// Pixel pages own their title bar and stage, so the skeleton draws them too;
// the shell wraps every other route in a stage itself.
export default function Loading() {
  const pathname = usePathname();
  if (!isMigratedRoute(pathname)) return <ListSkeleton />;
  return (
    <>
      <div className="pxl-pagetitle">
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="pxl-layout__stage">
        <ListSkeleton />
      </div>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="ml-auto h-9 w-9" />
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="rounded-lg border divide-y">
        <div className="h-9 bg-muted/40" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-6 px-4 py-3.5">
            <Skeleton className="h-4 w-[220px]" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="ml-auto h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
