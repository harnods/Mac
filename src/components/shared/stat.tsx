import type { ReactNode } from "react";
import { Text } from "@/pixel";

const secondary = { display: "block", color: "var(--mp-colors-text-secondary)" } as const;

/** A labelled figure: 12px label, the value at the h2 size, optional caption. */
export function Stat({ label, value, caption }: { label: string; value: ReactNode; caption?: ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <Text as="span" size="body-small" style={secondary}>
        {label}
      </Text>
      <Text as="span" size="h2" weight="semiBold" style={{ display: "block" }}>
        {value}
      </Text>
      {caption && (
        <Text as="span" size="body-small" style={secondary}>
          {caption}
        </Text>
      )}
    </div>
  );
}
