import { type ReactNode } from "react";
import { ContentList, Text } from "@/pixel";

export type ReportFigure = { label: ReactNode; value: ReactNode; note?: ReactNode; hidden?: boolean };

/**
 * A report's headline figures: a responsive grid of label / big value pairs
 * (Pixel ContentList), with an optional small note under a value.
 */
export function ReportFigures({ figures }: { figures: ReportFigure[] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(var(--mp-spacing-40), 1fr))",
        columnGap: "var(--mp-spacing-6)",
        rowGap: "var(--mp-spacing-4)",
      }}
    >
      {figures
        .filter((f) => !f.hidden)
        .map((f, i) => (
          <ContentList key={i} label={f.label}>
            <Text as="span" size="h2" weight="semiBold" style={{ display: "block" }}>
              {f.value}
            </Text>
            {f.note && (
              <Text as="span" size="body-small" style={{ display: "block", color: "var(--mp-colors-text-secondary)" }}>
                {f.note}
              </Text>
            )}
          </ContentList>
        ))}
    </div>
  );
}
