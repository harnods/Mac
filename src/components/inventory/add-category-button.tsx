"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, toast } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { NameModal } from "./name-modal";
import { createCategory } from "@/app/actions/inventory";

/** "New category" button + its modal (title bar: primary; empty state: secondary). */
export function AddCategoryButton({
  catType,
  variant = "primary",
}: {
  catType: string;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New category
      </Button>
      <NameModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="New category"
        label="Name"
        maxLength={80}
        onSubmit={async (name) => {
          const res = await createCategory({ name, type: catType });
          if (res.ok) {
            toast.success("Category created");
            router.refresh();
          }
          return res;
        }}
      />
    </>
  );
}
