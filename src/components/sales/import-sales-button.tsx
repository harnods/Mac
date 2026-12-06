"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/pixel";

// Loaded only when opened: keeps the file reader (exceljs) out of the Sales page bundle.
const ImportSalesDialog = dynamic(() => import("./import-sales-dialog").then((m) => m.ImportSalesDialog), { ssr: false });

export function ImportSalesButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Import from POS
      </Button>
      {open && <ImportSalesDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
