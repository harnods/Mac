"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  ActionsMenu,
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  Dropzone,
  FilterBar,
  FormControl,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  PopoverListItem,
  SegmentedControl,
  Select,
  Text,
  Toggle,
  Tooltip,
  toast,
} from "@/pixel";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  CircleMinus,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Redo2,
  Undo2,
} from "@/pixel/icons";
import { setMenuBookStory } from "@/app/actions/business-settings";
import { uploadItemImage } from "@/components/inventory/item-photo-field";
import { menuPhoto } from "./format";
import {
  COLUMN_LAYOUTS,
  IMAGE_RATIOS,
  STORY_BODY_FONTS,
  STORY_HEADING_FONTS,
  TEXT_PRESETS,
  THEME_PRESETS,
  blankBookPage,
  cloneBlock,
  clonePage,
  columnCount,
  findBlock,
  groupKey,
  insertBlock,
  newBlock,
  parseSlotKey,
  placedGroups,
  removeBlock,
  resolveBook,
  slotBlocks,
  slotKey,
  textBlock,
  updateBlock,
  type Align,
  type Block,
  type BlockType,
  type Book,
  type BookPage,
  type ColumnLayout,
  type ImageRatio,
  type Slot,
  type TextPreset,
  type Tone,
} from "./book";
import { BookView, type BookEdit, type BookViewData } from "./book-view";

/*
 * The canvas: the book in the middle (texts typed in place, photos clicked to
 * replace, blocks dragged by their handle within a page, into columns or onto
 * another page), a panel on the right for the selected block, the page and
 * the book (colors, fonts), and Add block, undo/redo and zoom above. Nothing
 * is stored until Save; a product is never changed from here.
 */

const BLOCK_NAMES: Record<BlockType, string> = {
  text: "Text",
  image: "Image",
  logo: "Logo",
  menu: "Menu list",
  product: "Product",
  divider: "Divider",
  spacer: "Space",
  columns: "Columns",
};

const FRAME_CSS = `
  .story-book.editing .bk-frame { position: relative; border-radius: 2px; }
  .story-book.editing .bk-frame:hover { outline: 1px dashed #8a8fa8; outline-offset: 3px; }
  .story-book.editing .bk-frame.is-sel { outline: 2px solid #4b61dd; outline-offset: 3px; }
  .story-book.editing .bk-frame.is-drag { opacity: .35; }
  .story-book.editing .bk-handle { position: absolute; right: 100%; top: 0; margin-right: 4px; opacity: 0; transition: opacity .15s; z-index: 2;
    background: var(--paper); border-radius: 6px; }
  .story-book.editing .bk-frame:hover > .bk-handle, .story-book.editing .bk-frame.is-sel > .bk-handle, .story-book.editing .bk-handle:focus-within { opacity: 1; }
  .story-book.editing .bk-slot { display: flex; flex-direction: column; flex: 1; min-height: 40px; }
  .story-book.editing .bk-slot.is-over { background: #4b61dd14; }
`;

const SIZES = [
  8, 9, 10, 11, 12, 12.5, 13, 14, 16, 18, 19, 20, 23, 25, 26, 28, 30, 34, 38,
  44, 52, 60, 72,
];
const SPACES = [
  0, 4, 8, 10, 12, 16, 20, 22, 24, 28, 32, 36, 44, 48, 60, 64, 80,
];
const HEIGHTS = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160, 200];
const WIDTHS = [25, 33, 40, 50, 60, 66, 75, 80, 90, 100];
const LOGO_WIDTHS = [60, 80, 100, 130, 160, 200, 240];
const GAPS = [0, 8, 12, 14, 16, 20, 24, 26, 28, 32, 40];

const opts = (
  list: (number | string)[],
  fmt: (v: number | string) => string = String,
) => {
  return list.map((v) => ({ value: String(v), label: fmt(v) }));
};
/** A Select's options, keeping a saved value that isn't in the list. */
const withValue = (list: number[], v: number) =>
  list.includes(v) ? list : [...list, v].sort((a, b) => a - b);

/** Undo and redo: the books before and after this one. */
type History = { past: Book[]; future: Book[] };

export function BookEditor({
  data,
  book: saved,
  photos,
  canEdit,
  controls,
}: {
  data: BookViewData;
  book: Book;
  photos: boolean;
  canEdit: boolean;
  /** The variant and theme bar, shown when not editing. */
  controls: ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState<History & { book: Book }>({
    book: saved,
    past: [],
    future: [],
  });
  const { book } = state;
  const [selected, setSelected] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<string | null>(
    saved.pages[0]?.id ?? null,
  );
  const [panel, setPanel] = useState<"block" | "page" | "book">("block");
  const [zoomPick, setZoomPick] = useState<"fit" | number>("fit");
  const [fit, setFit] = useState(1);
  const zoom = zoomPick === "fit" ? fit : zoomPick;
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [saving, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [photoFor, setPhotoFor] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [overflowing, setOverflowing] = useState<Set<string>>(new Set());
  const sheets = useRef(new Map<string, HTMLElement>());
  const menuInput = useMemo(
    () => ({
      book: data.book,
      brand: { name: data.brand.name, address: data.address ?? null },
    }),
    [data],
  );

  const dirty = state.past.length > 0;

  // Every change goes through here: kept for undo, and every category stays in a menu list.
  const update = useCallback(
    (fn: (b: Book) => Book) =>
      setState((s) => ({
        book: resolveBook(fn(s.book), menuInput),
        past: [...s.past.slice(-99), s.book],
        future: [],
      })),
    [menuInput],
  );
  const undo = useCallback(
    () =>
      setState((s) =>
        s.past.length
          ? {
              book: s.past[s.past.length - 1],
              past: s.past.slice(0, -1),
              future: [s.book, ...s.future],
            }
          : s,
      ),
    [],
  );
  const redo = useCallback(
    () =>
      setState((s) =>
        s.future.length
          ? {
              book: s.future[0],
              past: [...s.past, s.book],
              future: s.future.slice(1),
            }
          : s,
      ),
    [],
  );

  const select = (id: string | null, pageId?: string) => {
    setSelected(id);
    if (pageId) setActivePage(pageId);
    if (id) setPanel("block");
  };

  // Keys: undo/redo, Delete removes the selected block, Escape lets it go (not while typing).
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (typing) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        e.preventDefault();
        update((b) => removeBlock(b, selected));
        setSelected(null);
      } else if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, selected, undo, redo, update]);

  // Fit: the A4 page and the canvas's margins across the space there is.
  useEffect(() => {
    const el = canvasRef.current;
    if (!editing || !el) return;
    const ro = new ResizeObserver(() => {
      const a4 = (210 * 96) / 25.4 + 48;
      setFit(
        Math.max(
          0.4,
          Math.min(1, Math.floor(((el.clientWidth - 8) / a4) * 100) / 100),
        ),
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [editing]);

  // A page taller than A4 prints on two: marked on the canvas.
  useEffect(() => {
    if (!editing) return;
    const check = () => {
      const over = new Set<string>();
      for (const [id, el] of sheets.current)
        if (
          el.isConnected &&
          el.offsetHeight > (el.offsetWidth * 297) / 210 + 2
        )
          over.add(id);
      setOverflowing((prev) =>
        prev.size === over.size && [...over].every((x) => prev.has(x))
          ? prev
          : over,
      );
    };
    const ro = new ResizeObserver(check);
    for (const el of sheets.current.values()) ro.observe(el);
    check();
    return () => ro.disconnect();
  }, [editing, book]);

  function save() {
    setError(null);
    start(async () => {
      const r = await setMenuBookStory(book);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setState((s) => ({ book: s.book, past: [], future: [] }));
      setEditing(false);
      setSelected(null);
      toast.success("Menu book saved");
      router.refresh();
    });
  }
  function cancel() {
    setState({ book: saved, past: [], future: [] });
    setEditing(false);
    setSelected(null);
    setError(null);
  }

  /** Add a block after the selected one, or at the end of the page in view. */
  function add(make: () => Block) {
    const b = make();
    const at = selected ? findBlock(book, selected) : null;
    // A columns block can't go into a column.
    const slot: Slot =
      at && !(b.type === "columns" && at.slot.columnsId)
        ? at.slot
        : { pageId: activePage ?? book.pages[0].id };
    const index =
      at && slot === at.slot ? at.index + 1 : slotBlocks(book, slot).length;
    update((bk) => insertBlock(bk, b, slot, index));
    select(b.id, slot.pageId);
  }

  // ─── Drag and drop ──────────────────────────────────────────────────────────

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const collision: CollisionDetection = (args) => {
    // The smallest target under the pointer: a block in a column before the
    // column, a column before the columns block, that before the page.
    const area = (id: string | number) => {
      const r = args.droppableRects.get(id);
      return r ? r.width * r.height : Infinity;
    };
    const within = pointerWithin(args).filter((c) => c.id !== args.active.id);
    if (within.length)
      return [within.sort((a, b) => area(a.id) - area(b.id))[0]];
    return closestCenter(args);
  };
  function onDragStart(e: DragStartEvent) {
    setDragging(String(e.active.id));
    select(String(e.active.id));
  }
  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = findBlock(book, String(active.id));
    if (!from) return;
    let slot: Slot;
    let index: number;
    const overId = String(over.id);
    if (overId.startsWith("slot:")) {
      slot = parseSlotKey(overId.slice(5));
      index = slotBlocks(book, slot).filter(
        (b) => b.id !== from.block.id,
      ).length;
    } else {
      const to = findBlock(book, overId);
      if (!to) return;
      slot = to.slot;
      index = to.index;
    }
    if (from.block.type === "columns" && slot.columnsId) return;
    update((b) => insertBlock(b, from.block, slot, index));
    setActivePage(slot.pageId);
  }

  const edit: BookEdit = {
    update,
    pickPhoto: (id) => {
      select(id);
      setPhotoFor(id);
    },
    activePage,
    overflowing,
    sheetRef: (pageId) => (el) => {
      if (el) sheets.current.set(pageId, el);
      else sheets.current.delete(pageId);
    },
    onSheetClick: (pageId) => {
      setActivePage(pageId);
      setSelected(null);
    },
    list: (slot, blocks, render) => (
      <SlotList
        key={slotKey(slot)}
        slot={slot}
        blocks={blocks}
        render={render}
        selected={selected}
        zoom={zoom}
        onSelect={select}
      />
    ),
    pageTools: (page, _i, n) => (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--mp-spacing-3)",
        }}
      >
        <Text style={{ color: "var(--mp-colors-text-secondary)" }}>
          {n == null ? "Hidden page" : `Page ${String(n).padStart(2, "0")}`}
          {page.kicker ? `  ·  ${page.kicker}` : ""}
        </Text>
        {overflowing.has(page.id) && (
          <Text style={{ color: "var(--mp-colors-text-danger, #d9480f)" }}>
            Longer than A4, prints on two pages
          </Text>
        )}
      </div>
    ),
    addPage: (at) => (
      <Button
        variant="ghost"
        onClick={() => {
          const np = blankBookPage();
          update((b) => {
            const pages = [...b.pages];
            pages.splice(at, 0, np);
            return { ...b, pages };
          });
          setActivePage(np.id);
          setPanel("page");
          requestAnimationFrame(() =>
            sheets.current
              .get(np.id)
              ?.scrollIntoView({ behavior: "smooth", block: "start" }),
          );
        }}
      >
        <Icon size="sm">
          <Plus />
        </Icon>
        Add page
      </Button>
    ),
    itemTools: (id, it) => (
      <>
        <Tooltip content={it?.desc ? "Hide description" : "Show description"}>
          <Button
            variant="ghost"
            iconOnly
            aria-label={it?.desc ? "Hide description" : "Show description"}
            aria-pressed={!!it?.desc}
            onClick={() =>
              update((b) => ({
                ...b,
                items: {
                  ...b.items,
                  [id]: { ...b.items[id], desc: !it?.desc || undefined },
                },
              }))
            }
          >
            <Icon size="sm">
              <AlignLeft />
            </Icon>
          </Button>
        </Tooltip>
        <Tooltip
          content={it?.hidden ? "Show in the book" : "Hide from the book"}
        >
          <Button
            variant="ghost"
            iconOnly
            aria-label={it?.hidden ? "Show in the book" : "Hide from the book"}
            onClick={() =>
              update((b) => ({
                ...b,
                items: {
                  ...b.items,
                  [id]: { ...b.items[id], hidden: !it?.hidden || undefined },
                },
              }))
            }
          >
            <Icon size="sm">{it?.hidden ? <Eye /> : <EyeOff />}</Icon>
          </Button>
        </Tooltip>
      </>
    ),
  };

  if (!editing) {
    return (
      <>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "var(--mp-spacing-2)",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>{controls}</div>
          {canEdit && (
            <Button
              variant="tertiary"
              onClick={() => {
                setState({ book: saved, past: [], future: [] });
                setActivePage(saved.pages[0]?.id ?? null);
                setEditing(true);
              }}
            >
              Customize
            </Button>
          )}
        </div>
        <BookView
          data={data}
          book={saved}
          photos={photos}
          full={false}
          preview
        />
      </>
    );
  }

  const sel = selected ? findBlock(book, selected) : null;
  const page = book.pages.find((p) => p.id === activePage) ?? book.pages[0];

  return (
    <>
      <div
        style={{
          // Stuck to the stage's top edge: the stage's own padding is
          // covered too, so no page shows above the bar.
          position: "sticky",
          top: "calc(-1 * var(--mp-spacing-6))",
          zIndex: 5,
          background: "var(--mp-colors-background-stage)",
          marginTop: "calc(-1 * var(--mp-spacing-6))",
          paddingTop: "var(--mp-spacing-6)",
          paddingBottom: "var(--mp-spacing-3)",
          marginBottom: "calc(-1 * var(--mp-spacing-3))",
        }}
      >
        <FilterBar
          left={
            <>
              <ActionsMenu
                label="Add block"
                variant="secondary"
                groups={[
                  (Object.keys(TEXT_PRESETS) as TextPreset[]).map((k) => ({
                    label: TEXT_PRESETS[k].label,
                    onClick: () => add(() => textBlock(k)),
                  })),
                  [
                    {
                      label: "Image",
                      onClick: () => add(() => newBlock("image")),
                    },
                    {
                      label: "Logo",
                      onClick: () => add(() => newBlock("logo")),
                    },
                  ],
                  [
                    {
                      label: "Menu list",
                      onClick: () => add(() => newBlock("menu")),
                    },
                    {
                      label: "Product",
                      onClick: () => add(() => newBlock("product")),
                    },
                  ],
                  [
                    {
                      label: "Columns",
                      onClick: () => add(() => newBlock("columns")),
                    },
                    {
                      label: "Divider",
                      onClick: () => add(() => newBlock("divider")),
                    },
                    {
                      label: "Space",
                      onClick: () => add(() => newBlock("spacer")),
                    },
                  ],
                ]}
              />
              <Tooltip content="Undo">
                <Button
                  variant="ghost"
                  iconOnly
                  aria-label="Undo"
                  isDisabled={!state.past.length}
                  onClick={undo}
                >
                  <Icon size="sm">
                    <Undo2 />
                  </Icon>
                </Button>
              </Tooltip>
              <Tooltip content="Redo">
                <Button
                  variant="ghost"
                  iconOnly
                  aria-label="Redo"
                  isDisabled={!state.future.length}
                  onClick={redo}
                >
                  <Icon size="sm">
                    <Redo2 />
                  </Icon>
                </Button>
              </Tooltip>
              <Select
                aria-label="Zoom"
                value={String(zoomPick)}
                onChange={(e) =>
                  setZoomPick(
                    e.target.value === "fit" ? "fit" : Number(e.target.value),
                  )
                }
                options={[
                  {
                    value: "fit",
                    label: `Zoom: Fit (${Math.round(fit * 100)}%)`,
                  },
                  ...[0.5, 0.75, 1].map((z) => ({
                    value: String(z),
                    label: `Zoom: ${Math.round(z * 100)}%`,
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
      </div>
      {error && <Banner variant="danger">{error}</Banner>}

      <div
        style={{
          display: "flex",
          gap: "var(--mp-spacing-5)",
          alignItems: "flex-start",
        }}
      >
        <div
          ref={canvasRef}
          style={{ flex: 1, minWidth: 0, overflowX: "auto" }}
        >
          <style>{FRAME_CSS}</style>
          <DndContext
            sensors={sensors}
            collisionDetection={collision}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDragCancel={() => setDragging(null)}
          >
            <div style={{ zoom } as CSSProperties}>
              <BookView
                data={data}
                book={book}
                photos={photos}
                full={false}
                preview
                edit={edit}
              />
            </div>
            <DragOverlay dropAnimation={null}>
              {dragging ? (
                <div
                  style={{
                    padding: "var(--mp-spacing-2) var(--mp-spacing-3)",
                    background: "var(--mp-colors-background-surface, #fff)",
                    borderRadius: 6,
                    boxShadow: "0 4px 12px rgba(0,0,0,.15)",
                    width: "max-content",
                  }}
                >
                  <Text weight="semiBold">
                    {
                      BLOCK_NAMES[
                        findBlock(book, dragging)?.block.type ?? "text"
                      ]
                    }
                  </Text>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>

        <aside
          style={{
            width: 320,
            flexShrink: 0,
            position: "sticky",
            top: 72,
            maxHeight: "calc(100vh - 160px)",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "var(--mp-spacing-5)",
            paddingBottom: "var(--mp-spacing-5)",
          }}
        >
          <SegmentedControl
            name="panel"
            ariaLabel="Panel"
            value={panel}
            onChange={(v) => setPanel(v as typeof panel)}
            options={[
              { value: "block", label: "Block" },
              { value: "page", label: "Page" },
              { value: "book", label: "Book" },
            ]}
          />
          {panel === "block" &&
            (sel ? (
              <BlockPanel
                key={sel.block.id}
                block={sel.block}
                book={book}
                data={data}
                update={update}
                onSelect={select}
                onPhoto={() => setPhotoFor(sel.block.id)}
              />
            ) : (
              <Text style={{ color: "var(--mp-colors-text-secondary)" }}>
                Click a block on the page to change it, or add one with Add
                block. Drag a block by its handle to move it. Hover a menu item
                to show its description or hide it from the book.
              </Text>
            ))}
          {panel === "page" && page && (
            <PagePanel
              page={page}
              book={book}
              update={update}
              onActive={(id) => setActivePage(id)}
              scrollTo={(id) =>
                sheets.current
                  .get(id)
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            />
          )}
          {panel === "book" && <ThemePanel book={book} update={update} />}
        </aside>
      </div>

      <PhotoPicker
        open={!!photoFor}
        data={data}
        onClose={() => setPhotoFor(null)}
        onPick={(url, caption) => {
          const id = photoFor;
          if (!id) return;
          update((b) =>
            updateBlock(b, id, (x) =>
              x.type === "image"
                ? { ...x, url, caption: caption ?? x.caption }
                : x,
            ),
          );
          setPhotoFor(null);
        }}
      />
    </>
  );
}

// ─── Canvas pieces ────────────────────────────────────────────────────────────

/** A list of blocks that takes drops: a page's, or a column's. */
function SlotList({
  slot,
  blocks,
  render,
  selected,
  zoom,
  onSelect,
}: {
  slot: Slot;
  blocks: Block[];
  render: (b: Block) => ReactNode;
  selected: string | null;
  zoom: number;
  onSelect: (id: string, pageId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot:${slotKey(slot)}` });
  return (
    <SortableContext
      id={slotKey(slot)}
      items={blocks.map((b) => b.id)}
      strategy={verticalListSortingStrategy}
    >
      <div ref={setNodeRef} className={`bk-slot${isOver ? " is-over" : ""}`}>
        {blocks.map((b) => (
          <Frame
            key={b.id}
            block={b}
            selected={selected === b.id}
            zoom={zoom}
            onSelect={() => onSelect(b.id, slot.pageId)}
          >
            {render(b)}
          </Frame>
        ))}
      </div>
    </SortableContext>
  );
}

/** A block on the canvas: clicked to select it, dragged by its handle. */
function Frame({
  block,
  selected,
  zoom,
  onSelect,
  children,
}: {
  block: Block;
  selected: boolean;
  zoom: number;
  onSelect: () => void;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id });
  const fill = block.type === "spacer" && block.fill;
  const style: CSSProperties = {
    // The canvas may be zoomed: the drag moves in screen pixels.
    transform: transform
      ? `translate3d(${transform.x / zoom}px, ${transform.y / zoom}px, 0)`
      : undefined,
    transition,
    ...(fill ? { flex: 1, display: "flex", flexDirection: "column" } : {}),
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bk-frame${selected ? " is-sel" : ""}${isDragging ? " is-drag" : ""}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <span className="bk-handle" data-no-print>
        <Tooltip content="Drag to move" placement="left">
          <Button
            variant="ghost"
            iconOnly
            aria-label={`Move ${BLOCK_NAMES[block.type]}`}
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
          >
            <Icon size="sm">
              <GripVertical />
            </Icon>
          </Button>
        </Tooltip>
      </span>
      {children}
    </div>
  );
}

// ─── Panels ───────────────────────────────────────────────────────────────────

const panelStack: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--mp-spacing-4)",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={panelStack}>
      <Text size="label" weight="semiBold">
        {title}
      </Text>
      {children}
    </div>
  );
}

function AlignField({
  value,
  onChange,
}: {
  value: Align;
  onChange: (a: Align) => void;
}) {
  return (
    <FormControl label="Alignment">
      <SegmentedControl
        name="align"
        ariaLabel="Alignment"
        value={value}
        onChange={(v) => onChange(v as Align)}
        options={[
          { value: "left", ariaLabel: "Left", icon: <AlignLeft size={16} /> },
          {
            value: "center",
            ariaLabel: "Center",
            icon: <AlignCenter size={16} />,
          },
          {
            value: "right",
            ariaLabel: "Right",
            icon: <AlignRight size={16} />,
          },
        ]}
      />
    </FormControl>
  );
}

function NumberSelect({
  label,
  value,
  list,
  onChange,
  unit = "px",
}: {
  label: string;
  value: number;
  list: number[];
  onChange: (n: number) => void;
  unit?: string;
}) {
  return (
    <FormControl label={label}>
      <Select
        aria-label={label}
        value={String(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        options={opts(withValue(list, value), (v) => `${v}${unit}`)}
      />
    </FormControl>
  );
}

function ToneField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Tone;
  onChange: (t: Tone) => void;
}) {
  const custom = value.startsWith("#");
  return (
    <>
      <FormControl label={label}>
        <Select
          aria-label={label}
          value={custom ? "custom" : value}
          onChange={(e) =>
            onChange(
              e.target.value === "custom"
                ? "#000000"
                : (e.target.value as Tone),
            )
          }
          options={[
            { value: "ink", label: "Text" },
            { value: "muted", label: "Muted" },
            { value: "accent", label: "Accent" },
            { value: "paper", label: "Paper" },
            { value: "custom", label: "Custom" },
          ]}
        />
      </FormControl>
      {custom && (
        <HexField
          label="Custom color"
          value={value}
          onChange={(v) => onChange(v as Tone)}
        />
      )}
    </>
  );
}

/** A color as hex, with a swatch to pick it. */
function HexField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  // What's typed, while it isn't a whole color yet.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  return (
    <FormControl label={label}>
      <Input
        aria-label={label}
        value={text}
        onChange={(e) => {
          const v = e.target.value.trim();
          if (/^#[0-9a-f]{6}$/i.test(v)) {
            setDraft(null);
            onChange(v.toLowerCase());
          } else setDraft(v);
        }}
        prefix={
          <input
            type="color"
            aria-label={`${label} picker`}
            value={/^#[0-9a-f]{6}$/i.test(text) ? text : "#000000"}
            onChange={(e) => onChange(e.target.value)}
            style={{
              width: 20,
              height: 20,
              padding: 0,
              border: 0,
              background: "none",
              cursor: "pointer",
            }}
          />
        }
      />
    </FormControl>
  );
}

function SpacingFields({
  block,
  set,
}: {
  block: Block;
  set: (p: Partial<Block>) => void;
}) {
  if (!("above" in block)) return null;
  return (
    <Section title="Spacing">
      <NumberSelect
        label="Space above"
        value={block.above}
        list={SPACES}
        onChange={(above) => set({ above })}
      />
      <NumberSelect
        label="Space below"
        value={block.below}
        list={SPACES}
        onChange={(below) => set({ below })}
      />
    </Section>
  );
}

function BlockPanel({
  block,
  book,
  data,
  update,
  onSelect,
  onPhoto,
}: {
  block: Block;
  book: Book;
  data: BookViewData;
  update: (fn: (b: Book) => Book) => void;
  onSelect: (id: string | null) => void;
  onPhoto: () => void;
}) {
  const set = (patch: Partial<Block>) =>
    update((b) => updateBlock(b, block.id, patch));
  const at = findBlock(book, block.id);
  const move = (by: -1 | 1) =>
    update((b) => {
      const f = findBlock(b, block.id);
      return f ? insertBlock(b, f.block, f.slot, f.index + by) : b;
    });
  const count = at ? slotBlocks(book, at.slot).length : 0;
  const pageIndex = at ? book.pages.findIndex((p) => p.id === at.page.id) : -1;

  return (
    <div style={{ ...panelStack, gap: "var(--mp-spacing-6)" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--mp-spacing-1)",
        }}
      >
        <Text size="h3" style={{ marginRight: "auto" }}>
          {BLOCK_NAMES[block.type]}
        </Text>
        <Tooltip content="Move up">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Move block up"
            isDisabled={!at || at.index === 0}
            onClick={() => move(-1)}
          >
            <Icon size="sm">
              <ArrowUp />
            </Icon>
          </Button>
        </Tooltip>
        <Tooltip content="Move down">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Move block down"
            isDisabled={!at || at.index >= count - 1}
            onClick={() => move(1)}
          >
            <Icon size="sm">
              <ArrowDown />
            </Icon>
          </Button>
        </Tooltip>
        <Tooltip content="Duplicate">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Duplicate block"
            isDisabled={block.type === "menu"}
            onClick={() => {
              const copy = cloneBlock(block);
              update((b) => {
                const f = findBlock(b, block.id);
                return f ? insertBlock(b, copy, f.slot, f.index + 1) : b;
              });
              onSelect(copy.id);
            }}
          >
            <Icon size="sm">
              <Copy />
            </Icon>
          </Button>
        </Tooltip>
        <Tooltip content="Remove">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Remove block"
            onClick={() => {
              update((b) => removeBlock(b, block.id));
              onSelect(null);
            }}
          >
            <Icon size="sm">
              <CircleMinus />
            </Icon>
          </Button>
        </Tooltip>
      </div>

      {at && !at.slot.columnsId && book.pages.length > 1 && (
        <FormControl label="Page">
          <Select
            aria-label="Page"
            value={String(pageIndex)}
            onChange={(e) => {
              const to = book.pages[Number(e.target.value)];
              if (to)
                update((b) =>
                  insertBlock(b, block, { pageId: to.id }, to.blocks.length),
                );
            }}
            options={book.pages.map((p, i) => ({
              value: String(i),
              label: `${String(i + 1).padStart(2, "0")}  ${p.kicker || "Untitled"}`,
            }))}
          />
        </FormControl>
      )}

      {block.type === "text" && (
        <Section title="Text">
          <Text
            size="body-small"
            style={{ color: "var(--mp-colors-text-secondary)" }}
          >
            Type on the page to change the words. {"{month}"}, {"{brand}"} and{" "}
            {"{address}"} are filled in when printed.
          </Text>
          <FormControl label="Font">
            <Select
              aria-label="Font"
              value={block.font}
              onChange={(e) =>
                set({ font: e.target.value as "heading" | "body" })
              }
              options={[
                { value: "heading", label: "Title font" },
                { value: "body", label: "Body font" },
              ]}
            />
          </FormControl>
          <NumberSelect
            label="Size"
            value={block.size}
            list={SIZES}
            onChange={(size) => set({ size })}
          />
          <FormControl label="Weight">
            <Select
              aria-label="Weight"
              value={String(block.weight)}
              onChange={(e) =>
                set({ weight: Number(e.target.value) as 400 | 600 | 700 })
              }
              options={[
                { value: "400", label: "Regular" },
                { value: "600", label: "Semibold" },
                { value: "700", label: "Bold" },
              ]}
            />
          </FormControl>
          <ToneField
            label="Color"
            value={block.tone}
            onChange={(tone) => set({ tone })}
          />
          <AlignField
            value={block.align}
            onChange={(align) => set({ align })}
          />
          <Toggle
            label="Italic"
            checked={block.italic}
            onChange={(e) => set({ italic: e.target.checked })}
          />
          <Toggle
            label="Uppercase"
            checked={block.upper}
            onChange={(e) => set({ upper: e.target.checked })}
          />
        </Section>
      )}

      {block.type === "image" && (
        <Section title="Image">
          <div>
            <Button variant="secondary" onClick={onPhoto}>
              {block.url ? "Replace photo" : "Add photo"}
            </Button>
          </div>
          <RatioField
            value={block.ratio}
            onChange={(ratio) => set({ ratio })}
          />
          <NumberSelect
            label="Width"
            value={block.width}
            list={WIDTHS}
            unit="%"
            onChange={(width) => set({ width })}
          />
          <AlignField
            value={block.align}
            onChange={(align) => set({ align })}
          />
          <Toggle
            label="Caption"
            checked={block.showCaption}
            onChange={(e) => set({ showCaption: e.target.checked })}
          />
        </Section>
      )}

      {block.type === "logo" && (
        <Section title="Logo">
          <NumberSelect
            label="Width"
            value={block.width}
            list={LOGO_WIDTHS}
            onChange={(width) => set({ width })}
          />
          <AlignField
            value={block.align}
            onChange={(align) => set({ align })}
          />
        </Section>
      )}

      {block.type === "menu" && (
        <MenuFields
          block={block}
          book={book}
          data={data}
          update={update}
          set={set}
        />
      )}

      {block.type === "product" && (
        <Section title="Product">
          <FormControl label="Product">
            <Select
              aria-label="Product"
              value={block.productId ?? ""}
              placeholder="Select product"
              onChange={(e) => set({ productId: e.target.value || null })}
              options={data.book.flatMap((s) =>
                s.groups.flatMap((g) =>
                  g.products.map((p) => ({
                    value: p.id,
                    label: `${g.title} / ${p.name}`,
                  })),
                ),
              )}
            />
          </FormControl>
          <Toggle
            label="Photo"
            checked={block.showPhoto}
            onChange={(e) => set({ showPhoto: e.target.checked })}
          />
          {block.showPhoto && (
            <RatioField
              value={block.ratio}
              onChange={(ratio) => set({ ratio })}
            />
          )}
          <Toggle
            label="Description"
            checked={block.showDescription}
            onChange={(e) => set({ showDescription: e.target.checked })}
          />
          <Toggle
            label="Price"
            checked={block.showPrice}
            onChange={(e) => set({ showPrice: e.target.checked })}
          />
          <AlignField
            value={block.align}
            onChange={(align) => set({ align })}
          />
        </Section>
      )}

      {block.type === "divider" && (
        <Section title="Divider">
          <ToneField
            label="Color"
            value={block.tone}
            onChange={(tone) => set({ tone })}
          />
        </Section>
      )}

      {block.type === "spacer" && (
        <Section title="Space">
          <Toggle
            label="Fill the rest of the page"
            description="Pushes what follows to the foot of the page."
            checked={block.fill}
            onChange={(e) => set({ fill: e.target.checked })}
          />
          {!block.fill && (
            <NumberSelect
              label="Height"
              value={block.height}
              list={HEIGHTS}
              onChange={(height) => set({ height })}
            />
          )}
        </Section>
      )}

      {block.type === "columns" && (
        <Section title="Columns">
          <FormControl label="Layout">
            <Select
              aria-label="Layout"
              value={block.layout}
              onChange={(e) => {
                const layout = e.target.value as ColumnLayout;
                const n = columnCount(layout);
                // Fewer columns: the blocks of the ones dropped go into the last one kept.
                const cols =
                  block.cols.length > n
                    ? [
                        ...block.cols.slice(0, n - 1),
                        block.cols.slice(n - 1).flat(),
                      ]
                    : [
                        ...block.cols,
                        ...Array.from(
                          { length: n - block.cols.length },
                          () => [],
                        ),
                      ];
                set({ layout, cols });
              }}
              options={COLUMN_LAYOUTS.map((l) => ({
                value: l,
                label:
                  l === "1:1:1"
                    ? "Three equal"
                    : l === "1:1"
                      ? "Two equal"
                      : `Two, ${l.replace(":", " to ")}`,
              }))}
            />
          </FormControl>
          <NumberSelect
            label="Gap"
            value={block.gap}
            list={GAPS}
            onChange={(gap) => set({ gap })}
          />
          <FormControl label="Vertical alignment">
            <Select
              aria-label="Vertical alignment"
              value={block.valign}
              onChange={(e) =>
                set({ valign: e.target.value as "top" | "center" | "bottom" })
              }
              options={[
                { value: "top", label: "Top" },
                { value: "center", label: "Middle" },
                { value: "bottom", label: "Bottom" },
              ]}
            />
          </FormControl>
          <Text
            size="body-small"
            style={{ color: "var(--mp-colors-text-secondary)" }}
          >
            Drag blocks into a column, or select a block in a column and use Add
            block.
          </Text>
        </Section>
      )}

      <SpacingFields block={block} set={set} />
    </div>
  );
}

function RatioField({
  value,
  onChange,
}: {
  value: ImageRatio;
  onChange: (r: ImageRatio) => void;
}) {
  return (
    <FormControl label="Shape">
      <Select
        aria-label="Shape"
        value={value}
        onChange={(e) => onChange(e.target.value as ImageRatio)}
        options={IMAGE_RATIOS.map((r) => ({
          value: r,
          label: r === "1:1" ? "Square" : `${r.replace(":", " by ")}`,
        }))}
      />
    </FormControl>
  );
}

/** A menu list: its categories (one moves here from another list), columns and what each line shows. */
function MenuFields({
  block,
  book,
  data,
  update,
  set,
}: {
  block: Extract<Block, { type: "menu" }>;
  book: Book;
  data: BookViewData;
  update: (fn: (b: Book) => Book) => void;
  set: (p: Partial<Block>) => void;
}) {
  const placed = placedGroups(book);
  const pageNo = new Map(book.pages.map((p, i) => [p.id, i + 1]));
  return (
    <>
      <Section title="Categories">
        {data.book.flatMap(({ section, groups }) =>
          groups.map((g) => {
            const k = groupKey(section, g.title);
            const at = placed.get(k);
            const here = block.groups.includes(k);
            return (
              <Checkbox
                key={k}
                label={`${section} / ${book.groups[k]?.title || g.title}`}
                description={
                  !here && at
                    ? `On page ${String(pageNo.get(at.pageId) ?? 0).padStart(2, "0")}`
                    : undefined
                }
                checked={here}
                onChange={(e) =>
                  update((b) => {
                    // A category is in one list: checking it here takes it out of the other one.
                    const strip = (x: Book) =>
                      updateAll(x, (blk) =>
                        blk.type === "menu" && blk.id !== block.id
                          ? {
                              ...blk,
                              groups: blk.groups.filter((y) => y !== k),
                            }
                          : blk,
                      );
                    const next = e.target.checked ? strip(b) : b;
                    return updateBlock(next, block.id, (blk) =>
                      blk.type === "menu"
                        ? {
                            ...blk,
                            groups: e.target.checked
                              ? [...blk.groups, k]
                              : blk.groups.filter((y) => y !== k),
                          }
                        : blk,
                    );
                  })
                }
              />
            );
          }),
        )}
        <Text
          size="body-small"
          style={{ color: "var(--mp-colors-text-secondary)" }}
        >
          A category taken out of every list gets a page of its own at the end.
        </Text>
      </Section>
      <Section title="List">
        <FormControl label="Columns">
          <SegmentedControl
            name="menu-columns"
            ariaLabel="Columns"
            value={String(block.columns)}
            onChange={(v) => set({ columns: v === "1" ? 1 : 2 })}
            options={[
              { value: "1", label: "One" },
              { value: "2", label: "Two" },
            ]}
          />
        </FormControl>
        <NumberSelect
          label="Text size"
          value={block.itemSize}
          list={[10, 11, 12, 12.5, 13, 13.5, 14, 15, 16]}
          onChange={(itemSize) => set({ itemSize })}
        />
        <Toggle
          label="Category titles"
          checked={block.showTitles}
          onChange={(e) => set({ showTitles: e.target.checked })}
        />
        <Toggle
          label="Category notes"
          checked={block.showNotes}
          onChange={(e) => set({ showNotes: e.target.checked })}
        />
        <Toggle
          label="Prices"
          checked={block.showPrices}
          onChange={(e) => set({ showPrices: e.target.checked })}
        />
        <Toggle
          label="Variants"
          checked={block.showVariants}
          onChange={(e) => set({ showVariants: e.target.checked })}
        />
        <Toggle
          label="Add-ons"
          checked={block.showAddons}
          onChange={(e) => set({ showAddons: e.target.checked })}
        />
      </Section>
    </>
  );
}

/** Every block of the book through `fn`. */
function updateAll(book: Book, fn: (b: Block) => Block): Book {
  const walk = (list: Block[]): Block[] =>
    list.map((b) =>
      fn(b.type === "columns" ? { ...b, cols: b.cols.map(walk) } : b),
    );
  return {
    ...book,
    pages: book.pages.map((p) => ({ ...p, blocks: walk(p.blocks) })),
  };
}

function PagePanel({
  page,
  book,
  update,
  onActive,
  scrollTo,
}: {
  page: BookPage;
  book: Book;
  update: (fn: (b: Book) => Book) => void;
  onActive: (id: string) => void;
  scrollTo: (id: string) => void;
}) {
  const i = book.pages.findIndex((p) => p.id === page.id);
  const setPage = (patch: Partial<BookPage>) =>
    update((b) => ({
      ...b,
      pages: b.pages.map((p) => (p.id === page.id ? { ...p, ...patch } : p)),
    }));
  const move = (by: -1 | 1) =>
    update((b) => {
      const pages = [...b.pages];
      const [p] = pages.splice(i, 1);
      pages.splice(i + by, 0, p);
      return { ...b, pages };
    });
  const go = (id: string) => {
    onActive(id);
    scrollTo(id);
  };
  return (
    <div style={{ ...panelStack, gap: "var(--mp-spacing-6)" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--mp-spacing-1)",
        }}
      >
        <Text size="h3" style={{ marginRight: "auto" }}>
          Page {String(i + 1).padStart(2, "0")}
        </Text>
        <Tooltip content="Move up">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Move page up"
            isDisabled={i <= 0}
            onClick={() => move(-1)}
          >
            <Icon size="sm">
              <ArrowUp />
            </Icon>
          </Button>
        </Tooltip>
        <Tooltip content="Move down">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Move page down"
            isDisabled={i >= book.pages.length - 1}
            onClick={() => move(1)}
          >
            <Icon size="sm">
              <ArrowDown />
            </Icon>
          </Button>
        </Tooltip>
        <Tooltip content="Duplicate">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Duplicate page"
            onClick={() => {
              const copy = clonePage(page);
              update((b) => {
                const pages = [...b.pages];
                pages.splice(i + 1, 0, copy);
                return { ...b, pages };
              });
              onActive(copy.id);
            }}
          >
            <Icon size="sm">
              <Copy />
            </Icon>
          </Button>
        </Tooltip>
        <Tooltip content="Remove">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Remove page"
            isDisabled={book.pages.length <= 1}
            onClick={() => {
              update((b) => ({
                ...b,
                pages: b.pages.filter((p) => p.id !== page.id),
              }));
              onActive(book.pages[Math.max(0, i - 1)]?.id);
            }}
          >
            <Icon size="sm">
              <CircleMinus />
            </Icon>
          </Button>
        </Tooltip>
      </div>
      <Section title="Page">
        <FormControl
          label="Label"
          helpText="At the top right of the page, and its name here."
        >
          <Input
            aria-label="Label"
            value={page.kicker}
            onChange={(e) => setPage({ kicker: e.target.value.slice(0, 200) })}
          />
        </FormControl>
        <Toggle
          label="Header"
          description="Your name and the label."
          checked={page.showHeader}
          onChange={(e) => setPage({ showHeader: e.target.checked })}
        />
        <Toggle
          label="Footer"
          description="The month, footer text and page number."
          checked={page.showFooter}
          onChange={(e) => setPage({ showFooter: e.target.checked })}
        />
        <Toggle
          label="Hide page"
          description="Left out of the book and the PDF."
          checked={page.hidden}
          onChange={(e) => setPage({ hidden: e.target.checked })}
        />
      </Section>
      <Section title="Pages">
        <div style={{ display: "flex", flexDirection: "column" }}>
          {book.pages.map((p, j) => (
            <PopoverListItem
              key={p.id}
              isActive={p.id === page.id}
              onClick={() => go(p.id)}
            >
              {`${String(j + 1).padStart(2, "0")}  ${p.kicker || "Untitled"}${p.hidden ? " (hidden)" : ""}`}
            </PopoverListItem>
          ))}
        </div>
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              const np = blankBookPage();
              update((b) => {
                const pages = [...b.pages];
                pages.splice(i + 1, 0, np);
                return { ...b, pages };
              });
              onActive(np.id);
              requestAnimationFrame(() => scrollTo(np.id));
            }}
          >
            Add page
          </Button>
        </div>
      </Section>
    </div>
  );
}

function ThemePanel({
  book,
  update,
}: {
  book: Book;
  update: (fn: (b: Book) => Book) => void;
}) {
  const t = book.theme;
  const setTheme = (patch: Partial<Book["theme"]>) =>
    update((b) => ({ ...b, theme: { ...b.theme, ...patch } }));
  const preset = THEME_PRESETS.findIndex(
    (p) => p.paper === t.paper && p.ink === t.ink && p.accent === t.accent,
  );
  return (
    <div style={{ ...panelStack, gap: "var(--mp-spacing-6)" }}>
      <Section title="Colors">
        <FormControl label="Palette">
          <Select
            aria-label="Palette"
            value={preset < 0 ? "custom" : String(preset)}
            onChange={(e) => {
              const p = THEME_PRESETS[Number(e.target.value)];
              if (p) setTheme({ paper: p.paper, ink: p.ink, accent: p.accent });
            }}
            options={[
              ...THEME_PRESETS.map((p, i) => ({
                value: String(i),
                label: p.name,
              })),
              ...(preset < 0 ? [{ value: "custom", label: "Custom" }] : []),
            ]}
          />
        </FormControl>
        <HexField
          label="Paper"
          value={t.paper}
          onChange={(paper) => setTheme({ paper })}
        />
        <HexField
          label="Text"
          value={t.ink}
          onChange={(ink) => setTheme({ ink })}
        />
        <HexField
          label="Accent"
          value={t.accent}
          onChange={(accent) => setTheme({ accent })}
        />
      </Section>
      <Section title="Fonts">
        <FormControl label="Title font">
          <Select
            aria-label="Title font"
            value={t.fonts.heading || "default"}
            onChange={(e) =>
              setTheme({
                fonts: {
                  ...t.fonts,
                  heading: e.target.value === "default" ? "" : e.target.value,
                },
              })
            }
            options={[
              { value: "default", label: "Georgia" },
              ...STORY_HEADING_FONTS.map((f) => ({
                value: f.name,
                label: f.name,
              })),
            ]}
          />
        </FormControl>
        <FormControl label="Body font">
          <Select
            aria-label="Body font"
            value={t.fonts.body || "default"}
            onChange={(e) =>
              setTheme({
                fonts: {
                  ...t.fonts,
                  body: e.target.value === "default" ? "" : e.target.value,
                },
              })
            }
            options={[
              { value: "default", label: "Default" },
              ...STORY_BODY_FONTS.map((f) => ({
                value: f.name,
                label: f.name,
              })),
            ]}
          />
        </FormControl>
      </Section>
      <Section title="Footer">
        <FormControl
          label="Footer text"
          helpText="After the month, on every page with a footer."
        >
          <Input
            aria-label="Footer text"
            value={book.footer}
            onChange={(e) =>
              update((b) => ({ ...b, footer: e.target.value.slice(0, 200) }))
            }
          />
        </FormControl>
      </Section>
    </div>
  );
}

/** Pick a photo: one of the products' photos, or an image uploaded for the book. */
function PhotoPicker({
  open,
  data,
  onClose,
  onPick,
}: {
  open: boolean;
  data: BookViewData;
  onClose: () => void;
  onPick: (url: string | null, caption?: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seen = new Set<string>();
  const products = data.book
    .flatMap((s) => s.groups.flatMap((g) => g.products))
    .filter(
      (p) => p.image_url && !seen.has(p.image_url) && seen.add(p.image_url),
    );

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
    <Modal isOpen={open} onClose={onClose} size="xl">
      <ModalContent>
        <ModalHeader>
          Photo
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
            <FormControl
              label="Upload a photo"
              helpText="PNG, JPEG, or WebP, up to 5MB."
            >
              <Dropzone
                accept="image/png,image/jpeg,image/webp"
                isDisabled={uploading}
                onFilesSelected={(f) => void upload(f)}
              />
            </FormControl>
            {products.length > 0 && (
              <FormControl label="Or pick a product photo">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(112px, 1fr))",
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
