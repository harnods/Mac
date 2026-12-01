"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PageTitle } from "@/components/pixel";

/*
 * A back-office page on Pixel: the 72px page title bar, then the white stage
 * with its 24px padding. Server pages pass crumbs as hrefs; the router call
 * happens here on the client.
 */
export function PixelPage({
  title,
  breadcrumb,
  titleAdornment,
  actions,
  children,
}: {
  title: string;
  breadcrumb?: { label: string; href?: string }[];
  titleAdornment?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <>
      <PageTitle
        title={title}
        titleAdornment={titleAdornment}
        actions={actions}
        breadcrumb={breadcrumb?.map((c) => ({
          label: c.label,
          onClick: c.href ? () => router.push(c.href!) : undefined,
        }))}
      />
      <div className="pxl-layout__stage">{children}</div>
    </>
  );
}
