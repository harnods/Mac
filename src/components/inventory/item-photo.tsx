"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Modal, ModalBody, ModalCloseButton, ModalContent, ModalHeader, Text } from "@/pixel";
import { Image as ImageIcon } from "@/pixel/icons";
import { setItemPhoto } from "@/app/actions/inventory";
import { uploadItemImage } from "@/components/inventory/item-photo-field";

const box = {
  width: 240,
  height: 240,
  flexShrink: 0,
  borderRadius: "var(--pxl-radius-lg)",
  overflow: "hidden",
  background: "var(--mp-colors-background-neutral-subtle)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--mp-colors-text-secondary)",
} as const;

/**
 * An item's photo at 240×240 (the detail page); click it to see it full size
 * in a modal. Without a photo: a gray image placeholder. With `editItemId`
 * (the user may edit the item), the photo can be changed or removed right
 * here, without opening the edit form.
 */
export function ItemPhoto({
  src,
  name,
  editItemId,
}: {
  src: string | null | undefined;
  name: string;
  editItemId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function save(url: string | null) {
    const result = await setItemPhoto(editItemId!, url);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  async function pick(file: File | undefined) {
    if (!file || !editItemId) return;
    setError(null);
    setBusy(true);
    const uploaded = await uploadItemImage(file, editItemId);
    if ("error" in uploaded) setError(uploaded.error);
    else await save(uploaded.url);
    setBusy(false);
  }

  async function remove() {
    setError(null);
    setBusy(true);
    await save(null);
    setBusy(false);
  }

  const photo = src ? (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={`View ${name} photo larger`}
      style={{ ...box, padding: 0, border: "none", cursor: "zoom-in" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, sized by CSS */}
      <img src={src} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </button>
  ) : (
    <div style={box} role="img" aria-label={`${name}: no photo`}>
      <ImageIcon size={48} aria-hidden="true" />
    </div>
  );

  return (
    <>
      {editItemId ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)", width: 240, flexShrink: 0 }}>
          {photo}
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div style={{ display: "flex", gap: "var(--mp-spacing-4)", alignItems: "center" }}>
            <Button variant="textLink" onClick={() => input.current?.click()} isDisabled={busy}>
              {busy ? "Saving…" : src ? "Change photo" : "Upload photo"}
            </Button>
            {src && !busy && (
              <Button variant="textLink" onClick={() => void remove()}>
                Remove photo
              </Button>
            )}
          </div>
          {error && (
            <Text size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
              {error}
            </Text>
          )}
        </div>
      ) : (
        photo
      )}
      {src && (
        <Modal isOpen={open} onClose={() => setOpen(false)} size="lg">
          <ModalContent>
            <ModalHeader>
              {name}
              <ModalCloseButton />
            </ModalHeader>
            <ModalBody>
              {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, sized by CSS */}
              <img
                src={src}
                alt={name}
                style={{ display: "block", width: "100%", maxHeight: "75vh", objectFit: "contain", borderRadius: "var(--pxl-radius-md)" }}
              />
            </ModalBody>
          </ModalContent>
        </Modal>
      )}
    </>
  );
}
