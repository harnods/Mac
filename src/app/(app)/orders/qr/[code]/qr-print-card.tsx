"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Button, Skeleton, Text } from "@/pixel";
import { tableOrderUrl } from "@/lib/order-url";

/** The title bar's Print action (the card below auto-prints once on load). */
export function QrPrintButton() {
  return <Button onClick={() => window.print()}>Print</Button>;
}

/**
 * The printable table tent card: cafe name, table name, the order QR and a
 * scan hint. Opens the print dialog once the QR has rendered (one tap from POS).
 */
export function QrPrintCard({ name, code }: { name: string; code: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const printed = useRef(false);

  useEffect(() => {
    const target = tableOrderUrl(code);
    QRCode.toDataURL(target, { width: 720, margin: 1, errorCorrectionLevel: "M" }).then((d) => {
      setUrl(target);
      setDataUrl(d);
    });
  }, [code]);

  // Auto-open the print dialog once the QR has rendered (one-tap from POS).
  useEffect(() => {
    if (dataUrl && !printed.current) {
      printed.current = true;
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [dataUrl]);

  return (
    <>
      {/* Print rules: when printing, show only the tent card (a print-only
          behaviour no Pixel component covers — kept as the one style block). */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          [data-qr-tent], [data-qr-tent] * { visibility: visible !important; }
          [data-qr-tent] { position: absolute; inset: 0; margin: auto; border: none !important; }
        }
      `}</style>

      <div
        data-qr-tent=""
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "var(--mp-spacing-5)",
          maxWidth: "var(--mp-sizes-sm)",
          margin: "0 auto",
          padding: "var(--mp-spacing-10) var(--mp-spacing-8)",
          textAlign: "center",
          border: "var(--mp-border-widths-sm) solid var(--pxl-border-default)",
          borderRadius: "var(--pxl-radius-xl)",
          background: "var(--mp-colors-background-surface)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
          <Text as="span" size="body-small" weight="semiBold" style={{ color: "var(--mp-colors-text-secondary)", textTransform: "uppercase" }}>
            Machimoto Cafe
          </Text>
          <Text as="p" size="h1" weight="semiBold">
            {name}
          </Text>
        </div>

        <div
          style={{
            padding: "var(--mp-spacing-3)",
            border: "var(--mp-border-widths-sm) solid var(--pxl-border-default)",
            borderRadius: "var(--pxl-radius-lg)",
          }}
        >
          {dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt={`QR ${name}`}
              width={280}
              height={280}
              style={{ display: "block", width: "var(--mp-sizes-65)", height: "var(--mp-sizes-65)" }}
            />
          ) : (
            <Skeleton width="var(--mp-sizes-65)" height="var(--mp-sizes-65)" />
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
          <Text as="p" size="h2" weight="semiBold">
            Scan untuk pesan
          </Text>
          <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
            Arahkan kamera HP ke QR untuk lihat menu &amp; pesan langsung dari meja.
          </Text>
          <Text as="p" size="body-small" style={{ color: "var(--mp-colors-text-secondary)", wordBreak: "break-all" }}>
            {url}
          </Text>
        </div>
      </div>
    </>
  );
}
