import type { CSSProperties, ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getMyIdentity } from "@/app/actions/crew-self";
import { Avatar, Text } from "@/pixel";
import { CrewNav } from "@/components/crew/crew-nav";
import { NoAccessScreen } from "@/components/no-access-screen";

export const dynamic = "force-dynamic";

// Crew-app hosts where a back-office-only user should be bounced to the office.
const CREW_HOSTS = ["me.machimoto.cafe"];

/* Mobile-first frame: a phone-width column centred on a subtle ground. */
const ground: CSSProperties = {
  minHeight: "100dvh",
  background: "var(--mp-colors-background-neutral-subtle)",
};
const column: CSSProperties = {
  margin: "0 auto",
  display: "flex",
  flexDirection: "column",
  minHeight: "100dvh",
  width: "100%",
  maxWidth: "calc(var(--mp-sizes-sm) + var(--mp-spacing-16))",
  background: "var(--mp-colors-background-surface)",
};

export default async function MeLayout({ children }: { children: ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/me/login");

  // Gate the crew app by per-account access; bounce to the back office if that's
  // all they have, otherwise show the no-access screen.
  if (!profile.access_crew) {
    if (profile.access_backoffice) {
      const host = ((await headers()).get("host") ?? "").toLowerCase();
      redirect(CREW_HOSTS.includes(host) ? "https://admin.machimoto.cafe" : "/");
    }
    return <NoAccessScreen />;
  }

  // During the forced first-login password change, show a bare shell (no nav).
  if (profile.must_change_password) {
    return (
      <div style={ground}>
        <div style={{ ...column, padding: "var(--mp-spacing-6) var(--mp-spacing-4)" }}>{children}</div>
      </div>
    );
  }

  const me = await getMyIdentity();
  const name = me?.name ?? "there";
  const initials =
    me?.name
      ?.split(" ")
      .slice(0, 2)
      .map((s) => s[0])
      .join("")
      .toUpperCase() ?? "";

  return (
    <div style={ground}>
      <div style={column}>
        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--mp-spacing-3)",
            padding: "var(--mp-spacing-3) var(--mp-spacing-4)",
            background: "var(--mp-colors-background-surface)",
            borderBottom: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <Text as="p" size="label-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
              Hi,
            </Text>
            <Text
              as="p"
              size="h3"
              weight="semiBold"
              style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
            >
              {name}
            </Text>
          </div>
          <Avatar src={me?.photo_url ?? undefined} alt={name} fallback={initials} size="lg" />
        </header>
        <main style={{ flex: 1, padding: "var(--mp-spacing-5) var(--mp-spacing-4)" }}>{children}</main>
        <CrewNav />
      </div>
    </div>
  );
}
