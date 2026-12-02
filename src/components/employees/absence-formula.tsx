import { Text } from "@/pixel";

/** The absence deduction formula, set apart in a quiet box. */
export function AbsenceFormula() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-1)",
        padding: "var(--mp-spacing-3) var(--mp-spacing-4)",
        borderRadius: "var(--mp-radii-md)",
        border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default-subtle)",
        background: "var(--mp-colors-background-neutral-subtle)",
      }}
    >
      <Text as="span" size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
        Deduction formula
      </Text>
      <Text as="span" weight="semiBold">
        Basic salary ÷ Working days in the period × Absent days
      </Text>
    </div>
  );
}
