"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button } from "@/components/pixel";
import { roleLabel } from "@/lib/permissions";
import { setViewAsRole } from "@/app/actions/view-as";

export function ViewAsBanner({ role }: { role: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function exit() {
    startTransition(async () => {
      await setViewAsRole(null);
      router.refresh();
    });
  }

  return (
    <Banner variant="warning" title={`Previewing as ${roleLabel(role)}`}>
      This shows what that role can access.{" "}
      <Button variant="textLink" onClick={exit} isLoading={pending}>
        Exit preview
      </Button>
    </Banner>
  );
}
