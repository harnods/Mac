"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  EmptyState,
  FilterBar,
  UrlSearchInput,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow as PixelTableRow,
  Text,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { createTable, deleteTable } from "@/app/actions/tables";

export type TableRow = { id: string; name: string; code: string };

const NAME_MAX = 60;

function slugify(s: string) {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

/** New table: a name, and the URL code derived from it (editable). */
function NewTableModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const [saving, startSave] = useTransition();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ name?: string; code?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function close() {
    setName("");
    setCode("");
    setErrors({});
    setServerError(null);
    onClose();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "You must fill in table name";
    if (!code.trim()) next.code = "You must fill in URL code";
    setErrors(next);
    if (next.name || next.code) return;
    startSave(async () => {
      const res = await createTable({ name: name.trim(), code: code.trim() });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Table added");
      close();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={isOpen} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          New table
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={submit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl
                label="Table name"
                htmlFor="tname"
                isRequired
                maxLength={NAME_MAX}
                valueLength={name.length}
                isInvalid={!!errors.name}
                errorMessage={errors.name}
              >
                <Input
                  id="tname"
                  value={name}
                  maxLength={NAME_MAX}
                  isInvalid={!!errors.name}
                  isFullWidth
                  autoFocus
                  onChange={(e) => {
                    setName(e.target.value);
                    setCode(slugify(e.target.value));
                    setErrors({});
                  }}
                />
              </FormControl>
              <FormControl
                label="URL code"
                htmlFor="tcode"
                isRequired
                isInvalid={!!errors.code}
                errorMessage={errors.code}
                helpText={`The table's order link: /order/t/${code || "…"}`}
              >
                <Input
                  id="tcode"
                  value={code}
                  isInvalid={!!errors.code}
                  isFullWidth
                  onChange={(e) => {
                    setCode(slugify(e.target.value));
                    setErrors((x) => ({ ...x, code: undefined }));
                  }}
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={saving}>
                Save
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

/** "New table" — the title-bar primary, or the empty state's secondary. */
export function NewTableButton({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New table
      </Button>
      <NewTableModal isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The table's QR code (self-ordering link) with a PNG download. */
function QrModal({ table, origin, onClose }: { table: TableRow | null; origin: string; onClose: () => void }) {
  const [qr, setQr] = useState<{ code: string; url: string } | null>(null);
  const url = table ? `${origin}/order/t/${table.code}` : "";
  const dataUrl = table && qr?.code === table.code ? qr.url : null;

  useEffect(() => {
    if (!table) return;
    let live = true;
    QRCode.toDataURL(`${origin}/order/t/${table.code}`, { width: 300, margin: 2 }).then((u) => {
      if (live) setQr({ code: table.code, url: u });
    });
    return () => {
      live = false;
    };
  }, [table, origin]);

  return (
    <Modal isOpen={!!table} onClose={onClose} size="sm">
      <ModalContent>
        <ModalHeader>
          {table?.name}
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "var(--mp-spacing-4)",
            }}
          >
            {dataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={dataUrl}
                alt={`QR code for ${table?.name ?? "table"}`}
                width={280}
                height={280}
                style={{
                  display: "block",
                  border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
                  borderRadius: "var(--pxl-radius-md)",
                }}
              />
            ) : (
              <Skeleton width="var(--mp-sizes-65)" height="var(--mp-sizes-65)" borderRadius="var(--pxl-radius-md)" />
            )}
            <Text
              as="p"
              size="body-small"
              style={{ color: "var(--mp-colors-text-secondary)", textAlign: "center", wordBreak: "break-all" }}
            >
              {url}
            </Text>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={onClose}>
              Close
            </Button>
            {dataUrl && (
              <Button as="a" variant="primary" href={dataUrl} download={`qr-${table?.code}.png`}>
                Download PNG
              </Button>
            )}
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export function TableManager({ initialTables }: { initialTables: TableRow[] }) {
  const router = useRouter();
  const tables = initialTables;
  const [deleting, startDelete] = useTransition();
  const [qrTable, setQrTable] = useState<TableRow | null>(null);
  const [del, setDel] = useState<TableRow | null>(null);
  const q = useSearchParams().get("q") ?? "";
  const [origin] = useState(() => (typeof window !== "undefined" ? window.location.origin : ""));
  const needle = q.toLowerCase();
  const filteredTables = tables.filter(
    (t) => t.name.toLowerCase().includes(needle) || t.code.toLowerCase().includes(needle),
  );
  const { rows: sorted, sortHead } = useTableSort(filteredTables, {
    name: { type: "text", value: (t) => t.name },
    link: { type: "text", value: (t) => t.code },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  function remove() {
    if (!del) return;
    const { id, name } = del;
    startDelete(async () => {
      const res = await deleteTable(id);
      if (!res.ok) {
        // No field to show it next to: the delete itself failed.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`${name} deleted`);
      setDel(null);
      router.refresh();
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        right={
          <UrlSearchInput label="Search tables" />
        }
      />

      {filteredTables.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search."
          action={
            <Button variant="secondary" href="/settings/tables">
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table packed="beforeLast">
            <TableHead>
              <PixelTableRow>
                <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("link", "Order link")}</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </PixelTableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((t) => (
                <PixelTableRow key={t.id}>
                  <TableCell>{t.name}</TableCell>
                  <TableCell>/order/t/{t.code}</TableCell>
                  <TableCell align="right">
                    <RowActions
                      label={`Actions for ${t.name}`}
                      groups={[
                        [{ label: "View QR code", onClick: () => setQrTable(t) }],
                        [{ label: "Delete", onClick: () => setDel(t) }],
                      ]}
                    />
                  </TableCell>
                </PixelTableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}

      <QrModal table={qrTable} origin={origin} onClose={() => setQrTable(null)} />

      <DeleteConfirmModal
        isOpen={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        isLoading={deleting}
        object="table"
      />
    </div>
  );
}
