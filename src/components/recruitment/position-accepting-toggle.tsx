"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Toggle, toast } from "@/pixel";
import { setPositionAcceptingApplications } from "@/app/actions/recruitment";

/** In-table on/off toggle: when off, candidates can't pick this position on the
 *  public apply form. Persists immediately and refreshes the row. */
export function PositionAcceptingToggle({
  id,
  name,
  accepting,
  canEdit,
}: {
  id: string;
  name: string;
  accepting: boolean;
  canEdit: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  function handleToggle(checked: boolean) {
    start(async () => {
      const res = await setPositionAcceptingApplications(id, checked);
      if (!res.ok) {
        // The toggle has no field to show an error under.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(checked ? `${name} is now open for applications` : `${name} is closed for applications`);
      router.refresh();
    });
  }

  return (
    <Toggle
      checked={accepting}
      onChange={(e) => handleToggle(e.target.checked)}
      disabled={pending || !canEdit}
      aria-label={accepting ? `${name} is open for applications` : `${name} is closed for applications`}
      onClick={(e) => e.stopPropagation()}
    />
  );
}
