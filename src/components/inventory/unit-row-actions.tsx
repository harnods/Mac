"use client";

import { useState } from "react";
import { RowActions, toast } from "@/pixel";
import { NameModal } from "./name-modal";
import { renameUnit } from "@/app/actions/units";

/** A custom unit's ⋯ menu: Edit (rename). */
export function UnitRowActions({ code }: { code: string }) {
  const [editOpen, setEditOpen] = useState(false);
  return (
    <>
      <RowActions label={`Actions for ${code}`} groups={[[{ label: "Edit", onClick: () => setEditOpen(true) }]]} />
      <NameModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit unit"
        label="Code"
        initialValue={code}
        maxLength={20}
        submitLabel="Save changes"
        onSubmit={async (newCode) => {
          const res = await renameUnit(code, { code: newCode });
          if (res.ok) toast.success("Unit renamed");
          return res;
        }}
      />
    </>
  );
}
