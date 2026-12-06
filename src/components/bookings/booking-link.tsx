"use client";

import { useEffect, useState } from "react";
import { Button, Text, toast } from "@/pixel";

/**
 * The customer's pre-order link (/b/K7Q2), to send by WhatsApp: copy it, or
 * open WhatsApp with a message ready when the booking has a number.
 */
export function BookingLink({ code, phone, name, when }: { code: string; phone: string; name: string; when: string }) {
  const [origin, setOrigin] = useState("");
  // The address is only known in the browser; from the admin.* host, the cafe's own domain.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOrigin(window.location.origin.replace("://admin.", "://")), []);
  const link = `${origin}/b/${code}`;
  const first = name.trim().split(/\s+/)[0] ?? "";
  const message = `Hi ${first}, thank you for booking with us on ${when}. You can pick your menu here: ${link}`;
  // WhatsApp wants the number with the country code and digits only (08… → 628…).
  const digits = phone.replace(/\D/g, "").replace(/^0/, "62");
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.");
    }
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", flexWrap: "wrap" }}>
      <Text weight="semiBold" style={{ fontFamily: "var(--mp-fonts-mono, monospace)" }}>
        {link || `/b/${code}`}
      </Text>
      <Button variant="secondary" onClick={copy}>
        Copy link
      </Button>
      {digits.length >= 8 && (
        <Button variant="secondary" href={`https://wa.me/${digits}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener">
          Send on WhatsApp
        </Button>
      )}
    </div>
  );
}
