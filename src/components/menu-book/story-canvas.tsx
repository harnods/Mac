"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  Dropzone,
  FilterBar,
  FormControl,
  Icon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  PageMoreActions,
  Select,
  Text,
  Tooltip,
  toast,
} from "@/pixel";
import { AlignLeft, ArrowDown, ArrowUp } from "@/pixel/icons";
import { setMenuBookStory } from "@/app/actions/business-settings";
import { uploadItemImage } from "@/components/inventory/item-photo-field";
import { menuPhoto } from "./format";
import {
  blankPage,
  CLOSING_PAGE_ID,
  groupKey,
  MAX_PHOTOS,
  resolveStory,
  STORY_BODY_FONTS,
  STORY_HEADING_FONTS,
  type StoryConfig,
  type StoryPage,
} from "./story";
import { StoryBook, type StoryBookData } from "./story-book";

/** Where the photo picker puts the photo: the cover, or a page's photo slot. */
type PhotoTarget = { where: "cover" | string; index: number };

/**
 * The Story book in the app. Everyone sees the book; admins press Customize
 * to edit it as a canvas (texts typed in place, photos replaced from the
 * products' photos or uploaded, pages moved, hidden, added, categories moved
 * between pages), then Save for the whole tenant.
 */
export function StoryCanvas({
  data,
  story: saved,
  photos,
  canEdit,
  controls,
}: {
  data: StoryBookData;
  story: StoryConfig;
  photos: boolean;
  canEdit: boolean;
  /** The variant and theme bar, shown when not editing. */
  controls: ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [story, setStory] = useState(saved);
  const [dirty, setDirty] = useState(false);
  const [saving, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [photoTarget, setPhotoTarget] = useState<PhotoTarget | null>(null);
  const [categoriesOf, setCategoriesOf] = useState<StoryPage | null>(null);

  const update = (fn: (s: StoryConfig) => StoryConfig) => {
    setStory((s) => fn(s));
    setDirty(true);
  };
  const setPage = (id: string, fn: (p: StoryPage) => StoryPage) =>
    update((s) => ({
      ...s,
      pages: s.pages.map((p) => (p.id === id ? fn(p) : p)),
    }));
  const move = (i: number, by: -1 | 1) =>
    update((s) => {
      const pages = [...s.pages];
      const [p] = pages.splice(i, 1);
      pages.splice(i + by, 0, p);
      return { ...s, pages };
    });

  function save() {
    setError(null);
    start(async () => {
      const r = await setMenuBookStory(story);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setDirty(false);
      setEditing(false);
      toast.success("Menu book saved");
      router.refresh();
    });
  }
  function cancel() {
    setStory(saved);
    setDirty(false);
    setEditing(false);
    setError(null);
  }

  /** A page's photo count: fewer drops the last ones; more adds empty slots to fill. */
  function setPhotoCount(page: StoryPage, n: number) {
    setPage(page.id, (p) => ({
      ...p,
      photos:
        n <= p.photos.length
          ? p.photos.slice(0, n)
          : [
              ...p.photos,
              ...Array.from({ length: n - p.photos.length }, () => ({
                url: null,
                caption: "",
              })),
            ],
      asides: n === 1 && !p.asides.length ? [{ title: "", text: "" }] : p.asides,
    }));
  }

  const tools = (page: StoryPage, i: number, n: number | null) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "var(--mp-spacing-2)",
        flexWrap: "wrap",
      }}
    >
      <Text
        style={{
          color: "var(--mp-colors-text-secondary)",
          marginRight: "auto",
        }}
      >
        {n == null ? "Hidden page" : `Page ${String(n).padStart(2, "0")}`}
      </Text>
      <Tooltip content="Move up">
        <Button variant="ghost" iconOnly aria-label="Move page up" isDisabled={i === 0} onClick={() => move(i, -1)}>
          <Icon size="sm">
            <ArrowUp />
          </Icon>
        </Button>
      </Tooltip>
      <Tooltip content="Move down">
        <Button variant="ghost" iconOnly aria-label="Move page down" isDisabled={i === story.pages.length - 1} onClick={() => move(i, 1)}>
          <Icon size="sm">
            <ArrowDown />
          </Icon>
        </Button>
      </Tooltip>
      {photos && (
        <Select
          aria-label="Photos"
          value={String(page.photos.length)}
          onChange={(e) => setPhotoCount(page, Number(e.target.value))}
          options={Array.from({ length: MAX_PHOTOS + 1 }, (_, k) => ({
            value: String(k),
            label: k === 0 ? "No photos" : k === 1 ? "1 photo" : `${k} photos`,
          }))}
        />
      )}
      <Button variant="secondary" onClick={() => setCategoriesOf(page)}>
        Categories
      </Button>
      <PageMoreActions
        label="More page actions"
        groups={[
          [
            page.quote || page.quoteNote
              ? {
                  label: "Remove closing line",
                  onClick: () =>
                    setPage(page.id, (p) => ({
                      ...p,
                      quote: "",
                      quoteNote: "",
                    })),
                }
              : {
                  label: "Add closing line",
                  onClick: () =>
                    setPage(page.id, (p) => ({
                      ...p,
                      quote: "Thank you for coming.",
                    })),
                },
            ...(page.photos.length === 1
              ? [
                  {
                    label: "Add side text",
                    onClick: () =>
                      setPage(page.id, (p) => ({
                        ...p,
                        asides: [...p.asides, { title: "Heading", text: "" }],
                      })),
                  },
                  ...(page.asides.length
                    ? [
                        {
                          label: "Remove last side text",
                          onClick: () =>
                            setPage(page.id, (p) => ({
                              ...p,
                              asides: p.asides.slice(0, -1),
                            })),
                        },
                      ]
                    : []),
                ]
              : []),
          ],
          [
            {
              label: page.hidden ? "Show page" : "Hide page",
              onClick: () => setPage(page.id, (p) => ({ ...p, hidden: !p.hidden })),
            },
            ...(page.groups.length === 0 && page.id !== CLOSING_PAGE_ID
              ? [
                  {
                    label: "Delete page",
                    onClick: () =>
                      update((s) => ({
                        ...s,
                        pages: s.pages.filter((p) => p.id !== page.id),
                      })),
                  },
                ]
              : []),
          ],
        ]}
      />
    </div>
  );

  return (
    <>
      {editing ? (
        <FilterBar
          left={
            <>
              <Select
                aria-label="Title font"
                value={story.fonts.heading}
                onChange={(e) =>
                  update((s) => ({
                    ...s,
                    fonts: { ...s.fonts, heading: e.target.value },
                  }))
                }
                options={[
                  { value: "", label: "Title font: Georgia" },
                  ...STORY_HEADING_FONTS.map((f) => ({
                    value: f.name,
                    label: `Title font: ${f.name}`,
                  })),
                ]}
              />
              <Select
                aria-label="Body font"
                value={story.fonts.body}
                onChange={(e) =>
                  update((s) => ({
                    ...s,
                    fonts: { ...s.fonts, body: e.target.value },
                  }))
                }
                options={[
                  { value: "", label: "Body font: Default" },
                  ...STORY_BODY_FONTS.map((f) => ({
                    value: f.name,
                    label: `Body font: ${f.name}`,
                  })),
                ]}
              />
            </>
          }
          right={
            <ButtonGroup>
              <Button variant="secondary" onClick={cancel} isDisabled={saving}>
                Cancel
              </Button>
              <Button onClick={save} isLoading={saving} isDisabled={!dirty}>
                Save
              </Button>
            </ButtonGroup>
          }
        />
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "var(--mp-spacing-2)",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>{controls}</div>
          {canEdit && (
            <Button variant="tertiary" onClick={() => setEditing(true)}>
              Customize
            </Button>
          )}
        </div>
      )}
      {error && <Banner variant="danger">{error}</Banner>}

      <StoryBook
        data={data}
        story={story}
        photos={photos}
        full={false}
        preview
        edit={
          editing
            ? {
                update,
                pickPhoto: (where, index) => setPhotoTarget({ where, index }),
                itemTools: (id, shown) => (
                  <Tooltip content={shown ? "Hide description" : "Show description"}>
                    <Button
                      variant="ghost"
                      iconOnly
                      aria-label={shown ? "Hide description" : "Show description"}
                      aria-pressed={shown}
                      onClick={() =>
                        update((s) => ({
                          ...s,
                          items: { ...s.items, [id]: { ...s.items[id], desc: !shown || undefined } },
                        }))
                      }
                    >
                      <Icon size="sm">
                        <AlignLeft />
                      </Icon>
                    </Button>
                  </Tooltip>
                ),
                tools,
                coverTools: (
                  <Text style={{ color: "var(--mp-colors-text-secondary)" }}>Cover. Click a text to change it, or a photo to replace it.</Text>
                ),
                end: (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      update((s) => {
                        const end = s.pages.findIndex((p) => p.id === CLOSING_PAGE_ID);
                        const pages = [...s.pages];
                        pages.splice(end < 0 ? pages.length : end, 0, blankPage());
                        return { ...s, pages };
                      })
                    }
                  >
                    Add page
                  </Button>
                ),
              }
            : undefined
        }
      />

      <PhotoPicker
        target={photoTarget}
        data={data}
        onClose={() => setPhotoTarget(null)}
        onPick={(url, caption) => {
          const t = photoTarget;
          if (!t) return;
          if (t.where === "cover") update((s) => ({ ...s, cover: { ...s.cover, image: url } }));
          else
            setPage(t.where, (p) => ({
              ...p,
              photos: p.photos.map((ph, j) => (j === t.index ? { url, caption: caption ?? ph.caption } : ph)),
            }));
          setPhotoTarget(null);
        }}
      />

      <CategoriesModal
        page={categoriesOf}
        data={data}
        story={story}
        onClose={() => setCategoriesOf(null)}
        onSave={(keys) => {
          const page = categoriesOf;
          if (!page) return;
          // A category sits on one page: taking it here takes it off the other
          // one (a page left with no category goes); one taken off this page
          // gets its own page at the end.
          update((s) =>
            resolveStory(
              {
                ...s,
                pages: s.pages
                  .map((p) =>
                    p.id === page.id
                      ? {
                          ...p,
                          groups: [...p.groups.filter((k) => keys.includes(k)), ...keys.filter((k) => !p.groups.includes(k))],
                        }
                      : {
                          ...p,
                          groups: p.groups.filter((k) => !keys.includes(k)),
                        },
                  )
                  .filter((p, i) => p.id === page.id || p.groups.length > 0 || s.pages[i].groups.length === 0),
              },
              data,
            ),
          );
          setCategoriesOf(null);
        }}
      />
    </>
  );
}

/** Replace a photo: one of the products' photos, or an image uploaded for the book. */
function PhotoPicker({
  target,
  data,
  onClose,
  onPick,
}: {
  target: PhotoTarget | null;
  data: StoryBookData;
  onClose: () => void;
  onPick: (url: string | null, caption?: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seen = new Set<string>();
  const products = data.book
    .flatMap((s) => s.groups.flatMap((g) => g.products))
    .filter((p) => p.image_url && !seen.has(p.image_url) && seen.add(p.image_url));

  async function upload(files: File[]) {
    const file = files[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    const r = await uploadItemImage(file, "menu-book");
    setUploading(false);
    if ("error" in r) setError(r.error);
    else onPick(r.url);
  }

  return (
    <Modal isOpen={!!target} onClose={onClose} size="xl">
      <ModalContent>
        <ModalHeader>
          {target?.where === "cover" ? "Cover photo" : "Replace photo"}
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--mp-spacing-5)",
            }}
          >
            {error && <Banner variant="danger">{error}</Banner>}
            <FormControl label="Upload a photo" helpText="PNG, JPEG, or WebP, up to 5MB.">
              <Dropzone accept="image/png,image/jpeg,image/webp" isDisabled={uploading} onFilesSelected={(f) => void upload(f)} />
            </FormControl>
            {products.length > 0 && (
              <FormControl label="Or pick a product photo">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
                    gap: "var(--mp-spacing-3)",
                  }}
                >
                  {products.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onPick(p.image_url, p.name)}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "var(--mp-spacing-1)",
                        padding: 0,
                        border: 0,
                        background: "none",
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- a small thumbnail through the image optimizer */}
                      <img
                        src={menuPhoto(p.image_url!)}
                        alt=""
                        loading="lazy"
                        style={{
                          width: "100%",
                          aspectRatio: "1",
                          objectFit: "cover",
                          borderRadius: "var(--pxl-radius-md, 6px)",
                          display: "block",
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {p.name}
                      </Text>
                    </button>
                  ))}
                </div>
              </FormControl>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="secondary" onClick={() => onPick(null)}>
              Remove photo
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/** The categories on a page: tick the ones to show here (a category moves here from its page). */
function CategoriesModal({
  page,
  data,
  story,
  onClose,
  onSave,
}: {
  page: StoryPage | null;
  data: StoryBookData;
  story: StoryConfig;
  onClose: () => void;
  onSave: (keys: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[] | null>(null);
  const keys = picked ?? page?.groups ?? [];
  const pageOf = new Map<string, number>();
  let n = 1;
  for (const p of story.pages) {
    if (!p.hidden) n++;
    for (const k of p.groups) pageOf.set(k, p.hidden ? -1 : n);
  }
  const close = () => {
    setPicked(null);
    onClose();
  };
  return (
    <Modal isOpen={!!page} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          Categories on this page
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--mp-spacing-3)",
            }}
          >
            {data.book.flatMap(({ section, groups }) =>
              groups.map((g) => {
                const k = groupKey(section, g.title);
                const on = pageOf.get(k);
                const elsewhere = !page?.groups.includes(k) && on != null;
                return (
                  <Checkbox
                    key={k}
                    label={`${section} / ${story.groups[k]?.title || g.title}`}
                    description={elsewhere ? (on === -1 ? "On a hidden page" : `On page ${String(on).padStart(2, "0")}`) : undefined}
                    checked={keys.includes(k)}
                    onChange={(e) => setPicked(e.target.checked ? [...keys, k] : keys.filter((x) => x !== k))}
                  />
                );
              }),
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                onSave(keys);
                setPicked(null);
              }}
            >
              Apply
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
