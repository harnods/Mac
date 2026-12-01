"use client";

import { Button, Icon, Tooltip } from "@/pixel";
import { ArrowLeft } from "@/pixel/icons";

/** The crew app's back arrow before a sub-page title (36px icon button + tooltip). */
export function CrewBackButton({ href, label = "Back" }: { href: string; label?: string }) {
  return (
    <Tooltip content={label} placement="bottom">
      <Button variant="ghost" iconOnly href={href} aria-label={label}>
        <Icon size="sm">
          <ArrowLeft />
        </Icon>
      </Button>
    </Tooltip>
  );
}
