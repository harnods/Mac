"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { PageMoreActions } from "@/pixel";
import type { ItemTypeSlug } from "@/lib/item-types";

const ImportItemsDialog = dynamic(() => import("./import-items-dialog").then((m) => m.ImportItemsDialog), { ssr: false });

/** The ⋯ beside New product: Import, and the menu book (opens in a new tab). */
export function ProductMoreActions({ itemTypeSlug, canImport, showMenuBook }: { itemTypeSlug: ItemTypeSlug; canImport: boolean; showMenuBook: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageMoreActions
        groups={[
          [
            { label: "Import", onClick: () => setOpen(true), hidden: !canImport },
            { label: "Menu book", href: "/menu-book", newTab: true, hidden: !showMenuBook },
          ],
        ]}
      />
      {open && <ImportItemsDialog itemTypeSlug={itemTypeSlug} open={open} onOpenChange={setOpen} />}
    </>
  );
}
