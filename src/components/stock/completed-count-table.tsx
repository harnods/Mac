"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Banner,
  Button,
  ButtonGroup,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  Tooltip,
  toast,
  useProgressiveRows,
  useTableSort,
} from "@/pixel";
import { Pencil } from "@/pixel/icons";
import { formatNum } from "@/lib/units";
import { ITEM_TYPE_LABEL, Muted, SignedText, SubLine } from "@/components/stock/stock-ui";
import { updateCountItemNote } from "@/app/actions/stock";

export type CompletedCountItem = {
  id: string;
  qty_system: number;
  qty_counted: number | null;
  unit: string;
  note: string | null;
  item: { name: string; brand: string | null; type: string } | null;
};

const NOTE_MAX = 300;

function NoteCell({ itemId, itemName, note, canEdit }: { itemId: string; itemName: string; note: string | null; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(note ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openEditor() {
    setVal(note ?? "");
    setError(null);
    setOpen(true);
  }

  async function save() {
    setPending(true);
    const res = await updateCountItemNote(itemId, val);
    setPending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success("Note saved");
    setOpen(false);
    router.refresh();
  }

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-2)" }}>
      <span>{note || <Muted>—</Muted>}</span>
      {canEdit && (
        <>
          {/* Shown when the row is hovered (or the button has keyboard focus). */}
          <span className="pxl-row-hover-action">
            <Tooltip content="Edit note">
              <Button type="button" variant="ghost" iconOnly aria-label={`Edit note for ${itemName}`} onClick={openEditor}>
                <Icon size="sm">
                  <Pencil />
                </Icon>
              </Button>
            </Tooltip>
          </span>
          <Modal isOpen={open} onClose={() => setOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
            <ModalContent>
              <ModalHeader>
                Edit note
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                  {error && <Banner variant="danger">{error}</Banner>}
                  <FormControl label="Note" htmlFor={`note-${itemId}`} maxLength={NOTE_MAX} valueLength={val.length}>
                    <Textarea
                      id={`note-${itemId}`}
                      value={val}
                      onChange={(e) => setVal(e.target.value)}
                      rows={3}
                      maxLength={NOTE_MAX}
                      isFullWidth
                    />
                  </FormControl>
                </div>
              </ModalBody>
              <ModalFooter>
                <ButtonGroup footer>
                  <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="button" onClick={save} isLoading={pending}>
                    Save changes
                  </Button>
                </ButtonGroup>
              </ModalFooter>
            </ModalContent>
          </Modal>
        </>
      )}
    </div>
  );
}

/** A finished (or view-only) count's items: read-only quantities and variance, with an editable note. */
export function CompletedCountTable({ items, canEdit }: { items: CompletedCountItem[]; canEdit: boolean }) {
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const types = useMemo(
    () => [...new Set(items.map((i) => i.item?.type).filter((t): t is string => !!t))],
    [items],
  );

  const shown = useMemo(
    () =>
      items.filter(
        (i) => (!cat || i.item?.type === cat) && (i.item?.name ?? "").toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [items, cat, q],
  );

  const { rows: sorted, sortHead } = useTableSort(shown, {
    item: { type: "text", value: (r) => r.item?.name ?? "Deleted item" },
    category: { type: "text", value: (r) => ITEM_TYPE_LABEL[r.item?.type ?? ""] },
    system: { type: "number", value: (r) => r.qty_system },
    counted: { type: "number", value: (r) => r.qty_counted },
    variance: { type: "number", value: (r) => (r.qty_counted != null ? r.qty_counted - r.qty_system : null) },
    note: { type: "text", value: (r) => r.note },
  });
  const { visibleRows: pageRows, wrap: progressive } = useProgressiveRows(sorted, { noun: "items" });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
      <FilterBar
        left={
          <Autocomplete
            aria-label="Category"
            placeholder="Category"
            value={cat}
            onChange={setCat}
            isSearchable={false}
            isClearable
            isFullWidth={false}
            options={types.map((t) => ({ value: t, label: ITEM_TYPE_LABEL[t] ?? t }))}
          />
        }
        right={
          <Input
            variant="search"
            aria-label="Search items"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ("")}
          />
        }
      />

      {shown.length === 0 ? (
        <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
          No matching items.
        </Text>
      ) : (
        <div>
          {progressive(
<Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("item", "Item")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("category", "Category")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("system", "System qty")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("counted", "Counted qty")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("variance", "Variance")}</TableHeaderCell>
                {/* The unit apart from the numbers, after them (owner): one unit per row. */}
                <TableHeaderCell>Unit</TableHeaderCell>
                <TableHeaderCell>{sortHead("note", "Note")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((row) => {
                const counted = row.qty_counted;
                const variance = counted != null ? counted - row.qty_system : null;
                const name = row.item?.name ?? "Deleted item";
                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span style={{ display: "block" }}>{name}</span>
                      {row.item?.brand && <SubLine>{row.item.brand}</SubLine>}
                    </TableCell>
                    <TableCell>{ITEM_TYPE_LABEL[row.item?.type ?? ""] ?? "—"}</TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {formatNum(row.qty_system)}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {counted != null ? formatNum(counted) : <Muted>—</Muted>}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {variance == null ? (
                        <Muted>—</Muted>
                      ) : (
                        <SignedText value={variance}>
                          {formatNum(variance)}
                        </SignedText>
                      )}
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">{row.unit}</TableCell>
                    <TableCell>
                      <NoteCell itemId={row.id} itemName={name} note={row.note} canEdit={canEdit} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>,
          )}
        </div>
      )}
    </div>
  );
}
