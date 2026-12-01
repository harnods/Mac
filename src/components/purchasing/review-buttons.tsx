"use client";

import { useTransition } from "react";
import { toast } from "@/pixel";
import { Button } from "@/pixel";
import { reviewPurchaseRequest } from "@/app/actions/purchasing";

export function ReviewButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();

  function review(action: "approved" | "rejected") {
    start(async () => {
      const res = await reviewPurchaseRequest(id, action);
      if (!res.ok) toast.error(res.error);
      else toast.success(action === "approved" ? "Request approved" : "Request rejected");
    });
  }

  return (
    <div className="flex gap-2">
      <Button isDisabled={pending} onClick={() => review("approved")}>
        Approve
      </Button>
      <Button variant="secondary" isDisabled={pending} onClick={() => review("rejected")}>
        Reject
      </Button>
    </div>
  );
}
