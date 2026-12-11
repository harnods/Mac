"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ActionsMenu,
  Banner,
  Button,
  ButtonGroup,
  FilterBar,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  SegmentedControl,
  Select,
  Text,
  Toggle,
  toast,
} from "@/pixel";
import { setMenuBookTheme, setMenuSharing } from "@/app/actions/business-settings";
import { MENU_BOOK_THEMES, menuBookUrl, type MenuBookOptions, type MenuBookTheme } from "./themes";

/**
 * The filter bar above the preview: the variant (with photos or text only, in
 * the URL) and, for admins, the tenant's theme, saved as soon as it's picked.
 */
export function MenuBookControls({ canChangeTheme, ...o }: MenuBookOptions & { canChangeTheme: boolean }) {
  const router = useRouter();
  const [saving, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function pickTheme(theme: MenuBookTheme) {
    setError(null);
    start(async () => {
      const r = await setMenuBookTheme(theme);
      if (!r.ok) setError(r.error);
      else router.refresh();
    });
  }
  return (
    <>
      <FilterBar
        left={
          <SegmentedControl
            name="menu-book-variant"
            ariaLabel="Variant"
            value={o.photos ? "on" : "off"}
            onChange={(v) => router.replace(menuBookUrl("/menu-book", { ...o, photos: v === "on" }), { scroll: false })}
            options={[
              { value: "on", label: "With photos" },
              { value: "off", label: "Text only" },
            ]}
          />
        }
        right={
          canChangeTheme ? (
            <Select
              aria-label="Theme"
              value={o.theme}
              disabled={saving}
              onChange={(e) => pickTheme(e.target.value as MenuBookTheme)}
              options={MENU_BOOK_THEMES.map((t) => ({ value: t.value, label: `Theme: ${t.label}` }))}
            />
          ) : undefined
        }
      />
      {error && <Banner variant="danger">{error}</Banner>}
    </>
  );
}

/**
 * Save as PDF: opens the book's print page in a new tab, which opens the print
 * dialog once its photos are in (pick "Save as PDF"). With photos, a choice of
 * size: Full size (the original photos, sharp in print) or Compressed
 * (resized photos, a light file to send in a chat).
 */
export function MenuBookSave(o: MenuBookOptions) {
  const open = (full: boolean) => window.open(menuBookUrl("/print/menu-book", { ...o, full }, { print: "1" }), "_blank", "noopener");
  if (!o.photos) return <Button onClick={() => open(false)}>Save as PDF</Button>;
  return (
    <ActionsMenu
      label="Save as PDF"
      groups={[
        [
          { label: "Full size", onClick: () => open(true) },
          { label: "Compressed", onClick: () => open(false) },
        ],
      ]}
    />
  );
}

/** Print once every photo on the page has loaded (or failed). */
async function printWhenLoaded() {
  const imgs = [...document.querySelectorAll<HTMLImageElement>(".menu-book img, .story-book img")];
  await Promise.all(
    imgs.map((img) =>
      img.complete
        ? null
        : new Promise((done) => {
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          }),
    ),
  );
  await document.fonts.ready;
  window.print();
}

/** On the print page: open the print dialog when the photos are in, and a button to open it again. */
export function PrintOnLoad({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (auto) void printWhenLoaded();
  }, [auto]);
  return (
    <div data-no-print style={{ width: "210mm", margin: "0 auto 16px", display: "flex", justifyContent: "flex-end" }}>
      <Button onClick={() => void printWhenLoaded()}>Save as PDF</Button>
    </div>
  );
}

/**
 * Share: the public menu link (/menu/<slug>), a mobile page customers open,
 * share and save as PDF. Admins turn it on or off here; anyone may copy it
 * while it's on.
 */
export function MenuBookShare({
  isPublic,
  photos,
  slug,
  canChange,
}: {
  isPublic: boolean;
  photos: boolean;
  slug: string | null;
  canChange: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(isPublic);
  const [withPhotos, setWithPhotos] = useState(photos);
  const [saving, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  // The address is only known in the browser. From the admin.* back office the
  // link uses the cafe's own domain (admin.machimoto.cafe → machimoto.cafe).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOrigin(window.location.origin.replace("://admin.", "://")), []);
  if (!slug || (!canChange && !isPublic)) return null;
  const link = `${origin}/menu/${slug}`;

  /** Save the link's state as soon as it changes; put it back if that fails. */
  function save(next: { isPublic: boolean; photos: boolean }) {
    const before = { isPublic: on, photos: withPhotos };
    setError(null);
    setOn(next.isPublic);
    setWithPhotos(next.photos);
    start(async () => {
      const r = await setMenuSharing(next);
      if (!r.ok) {
        setOn(before.isPublic);
        setWithPhotos(before.photos);
        setError(r.error);
      } else router.refresh();
    });
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      setError("Couldn't copy. Select the link and copy it.");
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Share
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} size="md">
        <ModalContent>
          <ModalHeader>
            Share menu
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {error && <Banner variant="danger">{error}</Banner>}
              {canChange && (
                <Toggle
                  label="Public link"
                  description="Anyone with the link can see the menu on their phone, share it and save it as PDF."
                  checked={on}
                  disabled={saving}
                  onChange={(e) => save({ isPublic: e.target.checked, photos: withPhotos })}
                />
              )}
              {canChange && on && (
                <FormControl label="Show" helpText="Customers see the menu this way. They can't switch it.">
                  <SegmentedControl
                    name="menu-share-variant"
                    ariaLabel="Show"
                    value={withPhotos ? "on" : "off"}
                    onChange={(v) => save({ isPublic: true, photos: v === "on" })}
                    options={[
                      { value: "on", label: "With photos" },
                      { value: "off", label: "Text only" },
                    ]}
                  />
                </FormControl>
              )}
              {on ? (
                <FormControl label="Link" htmlFor="menu-share-link">
                  <Input id="menu-share-link" isFullWidth readOnly value={link} onFocus={(e) => e.target.select()} />
                </FormControl>
              ) : (
                <Text style={{ color: "var(--mp-colors-text-secondary)" }}>Turn on the public link to share the menu.</Text>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              {on && (
                <Button variant="secondary" href={link} target="_blank" rel="noopener">
                  Open
                </Button>
              )}
              {on ? <Button onClick={copy}>Copy link</Button> : <Button onClick={() => setOpen(false)}>Done</Button>}
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
