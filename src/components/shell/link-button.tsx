"use client";

import type { ComponentProps, MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/pixel";

type Props = Omit<Extract<ComponentProps<typeof Button>, { as: "a" }>, "as" | "href"> & { href: string };

/**
 * A Pixel Button that navigates: a real <a> (open in new tab still works), with
 * a plain left-click going through the Next router instead of a full reload.
 */
export function LinkButton({ href, onClick, ...props }: Props) {
  const router = useRouter();
  return (
    <Button
      {...props}
      as="a"
      href={href}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        router.push(href);
      }}
    />
  );
}
