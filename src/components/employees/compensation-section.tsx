"use client";

import { useState } from "react";
import { Button, DetailSection, Icon, InfoList, Text, Tooltip } from "@/pixel";
import { Eye, EyeOff } from "@/pixel/icons";

const secondary = { color: "var(--mp-colors-text-secondary)" };

/** Masked salary: six dots in the secondary colour. */
const COMP_DOTS = (
  <Text as="span" style={{ ...secondary, letterSpacing: "0.2em" }}>
    ••••••
  </Text>
);

/**
 * Compensation block for the crew detail page. Only rendered for viewers who
 * are allowed to see salary — but values are still masked by default and
 * revealed with the eye toggle, so pay isn't shown over-the-shoulder.
 */
export function CompensationSection({
  basicSalary,
  allowances,
}: {
  basicSalary: string | null;
  allowances: { name: string; amount: string; deduction?: boolean }[];
}) {
  const [shown, setShown] = useState(false);
  const label = shown ? "Hide compensation" : "Show compensation";

  return (
    <DetailSection
      title="Compensation"
      actions={
        <Tooltip content={label}>
          <Button variant="ghost" iconOnly aria-label={label} onClick={() => setShown((v) => !v)}>
            <Icon size="sm">{shown ? <EyeOff /> : <Eye />}</Icon>
          </Button>
        </Tooltip>
      }
    >
      <InfoList
        rows={[
          { label: "Basic salary", value: shown ? basicSalary : COMP_DOTS },
          {
            label: "Payroll components",
            value: shown ? (
              allowances.length > 0 ? (
                <span style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
                  {allowances.map((a, i) => (
                    <span
                      key={i}
                      style={{ display: "flex", justifyContent: "space-between", gap: "var(--mp-spacing-12)" }}
                    >
                      <Text as="span">
                        {a.name}
                        {a.deduction && (
                          <Text as="span" size="body-small" style={secondary}>
                            {" "}
                            (deduction)
                          </Text>
                        )}
                      </Text>
                      <Text as="span" style={secondary}>
                        {a.amount}
                      </Text>
                    </span>
                  ))}
                </span>
              ) : (
                <Text as="span" style={secondary}>
                  None
                </Text>
              )
            ) : (
              COMP_DOTS
            ),
          },
        ]}
      />
    </DetailSection>
  );
}
