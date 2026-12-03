"use client";

import { useState, useTransition } from "react";
import { Toggle, toast } from "@/pixel";
import { setTenantModule } from "@/app/actions/platform";
import { MODULES } from "@/lib/modules";

/** One switch per module. A module that depends on another is locked while that one is off. */
export function TenantModules({ tenantId, modules: initial }: { tenantId: string; modules: string[] }) {
  const [modules, setModules] = useState<string[]>(initial);
  const [pending, start] = useTransition();

  function toggle(key: string, label: string, enabled: boolean) {
    const before = modules;
    setModules(enabled ? [...modules, key] : modules.filter((m) => m !== key));
    start(async () => {
      const res = await setTenantModule(tenantId, key, enabled);
      if (!res.ok) {
        setModules(before);
        toast.error(res.error);
        return;
      }
      setModules(res.modules);
      toast.success(`${label} turned ${enabled ? "on" : "off"}`);
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
      {MODULES.map((m) => {
        const parent = m.requires ? MODULES.find((p) => p.key === m.requires) : undefined;
        const locked = !!parent && !modules.includes(parent.key);
        return (
          <Toggle
            key={m.key}
            label={m.label}
            description={locked ? `${m.description}. Needs ${parent!.label} turned on.` : m.description}
            checked={modules.includes(m.key) && !locked}
            disabled={pending || locked}
            onChange={(e) => toggle(m.key, m.label, e.target.checked)}
          />
        );
      })}
    </div>
  );
}
