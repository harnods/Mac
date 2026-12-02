"use client";

import { useState } from "react";
import { Modal, ModalBody, ModalCloseButton, ModalContent, ModalHeader } from "@/pixel";
import { Image as ImageIcon } from "@/pixel/icons";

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
 * in a modal. Without a photo: a gray image placeholder.
 */
export function ItemPhoto({ src, name }: { src: string | null | undefined; name: string }) {
  const [open, setOpen] = useState(false);
  if (!src) {
    return (
      <div style={box} role="img" aria-label={`${name}: no photo`}>
        <ImageIcon size={48} aria-hidden="true" />
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`View ${name} photo larger`}
        style={{ ...box, padding: 0, border: "none", cursor: "zoom-in" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, sized by CSS */}
        <img src={src} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </button>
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
    </>
  );
}
