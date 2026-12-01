import type { CSSProperties } from "react";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getMyContext } from "@/app/actions/crew-self";
import { getCrewPayslips } from "@/app/actions/payroll-run";
import { formatRp, formatDate } from "@/lib/format";
import { Text } from "@/pixel";
import { CrewEmpty, CrewList, CrewListItem, CrewPage, CrewPageTitle, mutedText } from "@/components/crew/crew-ui";

export const dynamic = "force-dynamic";

const line: CSSProperties = { display: "flex", justifyContent: "space-between", gap: "var(--mp-spacing-3)" };
const tabular: CSSProperties = { fontVariantNumeric: "tabular-nums" };

export default async function MePayslipPage() {
  const profile = await getCurrentProfile();
  if (profile?.must_change_password) redirect("/me/change-password");

  const context = await getMyContext();
  if (!context?.employee) {
    return <CrewEmpty title="No crew profile" description="This account isn't linked to a crew profile." />;
  }

  const slips = await getCrewPayslips(context.employee.id);

  return (
    <CrewPage>
      <CrewPageTitle>Payslip</CrewPageTitle>
      {slips.length === 0 ? (
        <CrewEmpty title="No payslips" description="Your payslips will appear here." />
      ) : (
        <CrewList>
          {slips.map((s) => {
            const earnings = s.lines?.filter((l) => l.kind === "earning") ?? [];
            const deductions = s.lines?.filter((l) => l.kind === "deduction") ?? [];
            return (
              <CrewListItem key={s.id} style={{ gap: "var(--mp-spacing-3)", padding: "var(--mp-spacing-4) 0" }}>
                <div style={{ ...line, alignItems: "flex-start" }}>
                  <div>
                    <Text as="p" size="body" weight="semiBold">
                      {formatDate(s.run.period_start)} – {formatDate(s.run.period_end)}
                    </Text>
                    <Text as="p" size="body-small" style={mutedText}>
                      Paid {formatDate(s.run.payday)}
                    </Text>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <Text as="p" size="body-small" style={mutedText}>
                      Take home
                    </Text>
                    <Text as="p" size="h3" weight="semiBold" style={tabular}>
                      {formatRp(s.thp)}
                    </Text>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
                  {earnings.map((l) => (
                    <div key={l.id} style={line}>
                      <Text as="span" size="body" style={mutedText}>
                        {l.label}
                      </Text>
                      <Text as="span" size="body" style={tabular}>
                        {formatRp(l.amount)}
                      </Text>
                    </div>
                  ))}
                  {deductions.map((l) => (
                    <div key={l.id} style={line}>
                      <Text as="span" size="body" style={mutedText}>
                        {l.label}
                      </Text>
                      <Text as="span" size="body" style={{ ...tabular, color: "var(--mp-colors-text-danger)" }}>
                        -{formatRp(l.amount)}
                      </Text>
                    </div>
                  ))}
                </div>
              </CrewListItem>
            );
          })}
        </CrewList>
      )}
    </CrewPage>
  );
}
