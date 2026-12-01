"use client";

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ButtonGroup } from "@/components/pixel";

/*
 * The page title bar lives in the shell (BaseLayout's pageTitle slot), above
 * the stage, as in the reference app's AppShell. A page puts its title-bar
 * actions there through this portal: secondary → primary inside one
 * ButtonGroup (docs: page-title-bar.md).
 */

const HostContext = createContext<HTMLElement | null>(null);

export const PageTitleActionsHost = HostContext.Provider;

export function PageTitleActions({ children }: { children: ReactNode }) {
  const host = useContext(HostContext);
  if (!host) return null;
  return createPortal(<ButtonGroup>{children}</ButtonGroup>, host);
}
