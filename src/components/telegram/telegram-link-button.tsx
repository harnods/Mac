"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button, Input, Text, TextLink, toast } from "@/pixel";
import { createTelegramLink, unlinkMyTelegram } from "@/app/actions/telegram";

type Pending = { url: string; username: string; command: string };

const stack = { display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" } as const;

/**
 * Connect the signed-in user's Telegram account to the purchasing bot.
 * Opens a one-time t.me deep link; because that link only works when the
 * Telegram app can be launched, the "/start <code>" command is also shown to
 * paste into the bot chat manually (phone, desktop or web.telegram.org).
 */
export function TelegramLinkButton({
  linkedAs,
  className,
}: {
  /** "@username" / name when already linked, else null. */
  linkedAs: string | null;
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState<Pending | null>(null);

  function connect() {
    start(async () => {
      const res = await createTelegramLink();
      if (!res.ok) {
        // The bot call failed on the server: no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      setLink({ url: res.url, username: res.username, command: res.command });
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  function unlink() {
    start(async () => {
      const res = await unlinkMyTelegram();
      if (!res.ok) {
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Telegram terputus");
      router.refresh();
    });
  }

  async function copyCommand() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.command);
      toast.success("Perintah disalin");
    } catch {
      // The clipboard refused: a browser failure, not a field error.
      toast.error("Tidak bisa menyalin — salin manual"); // pixel-police-allow-toast-error
    }
  }

  if (linkedAs) {
    return (
      <div className={className}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--mp-spacing-3)",
          }}
        >
          <Text as="span">
            Terhubung sebagai{" "}
            <Text as="span" weight="semiBold">
              {linkedAs}
            </Text>
          </Text>
          <Button variant="secondary" onClick={unlink} isLoading={pending}>
            Putuskan
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div style={stack}>
        <div>
          <Button variant="secondary" onClick={connect} isLoading={pending}>
            Hubungkan Telegram
          </Button>
        </div>
        {link && (
          <Banner variant="info">
            <div style={stack}>
              <Text>
                Di Telegram, buka chat{" "}
                <TextLink href={link.url} target="_blank" rel="noopener noreferrer">
                  @{link.username}
                </TextLink>{" "}
                dan tekan Start.
              </Text>
              <Text>
                Kalau Telegram tidak terbuka, kirim pesan ini ke @{link.username} (dari HP, Telegram Desktop, atau
                web.telegram.org):
              </Text>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                <Input aria-label="Perintah untuk bot" value={link.command} readOnly isFullWidth />
                <Button type="button" variant="secondary" onClick={copyCommand}>
                  Salin
                </Button>
              </div>
              <Text size="body-small">
                Berlaku 15 menit, sekali pakai. Setelah bot membalas &ldquo;Akun terhubung&rdquo;,{" "}
                <Button type="button" variant="textLink" onClick={() => router.refresh()}>
                  muat ulang
                </Button>{" "}
                halaman ini.
              </Text>
            </div>
          </Banner>
        )}
      </div>
    </div>
  );
}
