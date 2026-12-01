"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, toast } from "@/pixel";
import { completeStockCount } from "@/app/actions/stock";

export function CompleteCountButton({ countId }: { countId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function handleComplete() {
    start(async () => {
      const res = await completeStockCount(countId);
      if (!res.ok) {
        // A workflow step failed on the server: no field to show it under.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Stock count completed — on_hand updated");
      router.refresh();
    });
  }

  return (
    <Button onClick={handleComplete} isLoading={pending}>
      Complete count
    </Button>
  );
}
