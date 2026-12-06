"use client";

import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Popover, PopoverDivider, PopoverListItem, PopoverSubmenu, Tooltip } from "@/pixel";
import { Check } from "@/pixel/icons";
import { SHELL_TINTS, applyShellTint, readShellTint, type ShellTint } from "@/lib/shell-tint";
import { createClient } from "@/lib/supabase/client";
import { ClearDataDialog } from "@/components/clear-data-dialog";
import type { Profile } from "@/lib/supabase/types";
import { isSuperRole, roleLabel } from "@/lib/permissions";
import { setViewAsRole } from "@/app/actions/view-as";

/**
 * The account menu behind the header's user snapshot. The trigger is the Header
 * bar pattern's own user snapshot (initials · name · role), as the reference
 * AppShell's AccountMenu renders it; the menu is a Pixel Popover. Same actions
 * as before: View as (Super admin), Clear all data (non-production), Sign out.
 */
export function AccountMenu({
  profile,
  roles = [],
  viewingAsRole = null,
}: {
  profile: Profile;
  roles?: string[];
  viewingAsRole?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [, startTransition] = useTransition();
  const [tint, setTint] = useState<ShellTint>("default");
  // Read after mount: the server can't see this browser's choice.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setTint(readShellTint()), []);
  function pickTint(t: ShellTint) {
    setTint(t);
    applyShellTint(t);
  }

  // View-as is only ever applied to a real Super admin, so an active preview
  // implies the underlying account is Super admin even though profile.role now
  // shows the previewed role.
  const isRealSuperAdmin = !!viewingAsRole || isSuperRole(profile.role);
  const viewAsRoles = roles.filter((r) => !isSuperRole(r));
  const showClearData = isRealSuperAdmin && !viewingAsRole && process.env.NODE_ENV !== "production";

  const name = profile.full_name || profile.email;
  const initials =
    name
      .split(/[\s@]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join("") || "?";

  async function signOut() {
    setOpen(false);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  function viewAs(role: string | null) {
    setOpen(false);
    startTransition(async () => {
      await setViewAsRole(role);
      router.refresh();
    });
  }

  return (
    <>
      <Popover
        isOpen={open}
        onClose={() => setOpen(false)}
        placement="bottom-end"
        trigger={
          <button
            type="button"
            className="pxl-headerbar__user"
            aria-haspopup="true"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="pxl-headerbar__avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="pxl-headerbar__user-text">
              <span className="pxl-headerbar__user-name">{name}</span>
              <span className="pxl-headerbar__user-company">
                {roleLabel(profile.role)}
                {viewingAsRole ? " (preview)" : ""}
              </span>
            </span>
          </button>
        }
      >
        {isRealSuperAdmin && viewAsRoles.length > 0 && (
          <PopoverSubmenu label="View as">
            {viewingAsRole && (
              <PopoverListItem onClick={() => viewAs(null)}>Exit preview</PopoverListItem>
            )}
            {viewAsRoles.map((r) => (
              <PopoverListItem key={r} isActive={viewingAsRole === r} onClick={() => viewAs(r)}>
                {roleLabel(r)}
              </PopoverListItem>
            ))}
          </PopoverSubmenu>
        )}
        {showClearData && (
          <PopoverListItem
            onClick={() => {
              setOpen(false);
              setClearOpen(true);
            }}
          >
            Clear all data
          </PopoverListItem>
        )}
        {(showClearData || (isRealSuperAdmin && viewAsRoles.length > 0)) && <PopoverDivider />}
        <div className="pxl-shell-tints__label" id="shell-tint-label">Colour</div>
        <div className="pxl-shell-tints" role="group" aria-labelledby="shell-tint-label">
          {SHELL_TINTS.map((t) => (
            <Tooltip key={t.value} content={t.label}>
              <button
                type="button"
                className="pxl-shell-tint"
                aria-label={t.label}
                aria-pressed={tint === t.value}
                style={{ "--tint-swatch": t.swatch } as CSSProperties}
                onClick={() => pickTint(t.value)}
              >
                {tint === t.value && <Check size={16} aria-hidden="true" />}
              </button>
            </Tooltip>
          ))}
        </div>
        <PopoverDivider />
        <PopoverListItem onClick={signOut}>Sign out</PopoverListItem>
      </Popover>

      {showClearData && <ClearDataDialog open={clearOpen} onOpenChange={setClearOpen} />}
    </>
  );
}
