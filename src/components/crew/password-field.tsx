"use client";

import { useState } from "react";
import { Button, Input, type InputProps } from "@/pixel";

/**
 * A Pixel Input for a password with a Show / Hide text action in its suffix
 * (the sign-in pages and the crew app's change-password form).
 */
export function PasswordField(props: Omit<InputProps, "type" | "suffix">) {
  const [show, setShow] = useState(false);
  return (
    <Input
      {...props}
      type={show ? "text" : "password"}
      suffix={
        <Button
          type="button"
          variant="textLink"
          tabIndex={-1}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          onClick={() => setShow((s) => !s)}
        >
          {show ? "Hide" : "Show"}
        </Button>
      }
    />
  );
}
