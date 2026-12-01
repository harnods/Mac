"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

/**
 * A decimal-friendly numeric input. Renders a text input (so the browser
 * doesn't block the "," key like type="number" does) with a numeric mobile
 * keypad, and only permits digits plus a single "." or "," separator.
 *
 * Value is kept as a raw string — parse it with `parseDecimal()` at submit
 * time. `onValueChange` gives the cleaned string directly.
 */
type Props = Omit<
  React.ComponentProps<typeof Input>,
  "type" | "inputMode" | "onChange" | "value"
> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Allow only whole numbers (no separator). Default false. */
  integer?: boolean;
};

export { cleanDecimal } from "@/components/shared/decimal";
import { cleanDecimal } from "@/components/shared/decimal";

export function DecimalInput({ value, onValueChange, integer = false, ...props }: Props) {
  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    onValueChange(cleanDecimal(e.target.value, integer));
  }

  return (
    <Input
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      value={value}
      onChange={handleChange}
      {...props}
    />
  );
}
