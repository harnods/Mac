"use client";

import { Autocomplete } from "@/pixel";

export type TelegramGroup = { chatId: number; title: string };

const MISSING_LABEL = "Grup tidak tersedia (bot dikeluarkan?)";

/**
 * Pick one of the Telegram groups the bot has been added to, or none (clear
 * the field). A Pixel Autocomplete (rule/select-pixel-component).
 */
export function GroupPicker({
  groups,
  value,
  onChange,
  disabled,
  ariaLabel = "Telegram group",
}: {
  groups: TelegramGroup[];
  value: number | null;
  onChange: (chatId: number | null) => void;
  disabled?: boolean;
  ariaLabel?: string;
  /** Kept for callers; layout comes from the surrounding container. */
  className?: string;
}) {
  const selected = groups.find((g) => g.chatId === value) ?? null;
  // A saved group the bot has since left still shows, flagged.
  const missing = value != null && !selected;

  const options = [
    ...(missing ? [{ value: String(value), label: MISSING_LABEL, isDisabled: true }] : []),
    ...groups.map((g) => ({ value: String(g.chatId), label: g.title })),
  ];

  return (
    <Autocomplete
      aria-label={ariaLabel}
      placeholder="Group"
      value={value != null ? String(value) : null}
      onChange={(v) => {
        const next = v == null ? null : Number(v);
        if (next !== value) onChange(next);
      }}
      isSearchable
      isClearable
      isDisabled={disabled}
      emptyText={groups.length === 0 ? "Belum ada grup. Tambahkan bot ke grup Telegram dulu." : "No groups found"}
      options={options}
    />
  );
}
