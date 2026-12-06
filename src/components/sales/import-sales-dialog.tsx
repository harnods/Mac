"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  ErpDropzone,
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
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { formatDate, formatRp } from "@/lib/format";
import {
  AMOUNT_FIELDS,
  NEW_PRODUCT,
  POS_FIELDS,
  distinctNames,
  findHeader,
  formatFits,
  groupReceipts,
  guessColumns,
  guessDateFormat,
  guessOnce,
  guessStatuses,
  missingColumns,
  parseCsv,
  resolveReceipts,
  suggestModifier,
  suggestPayment,
  suggestProduct,
  summarizeDays,
  type AmountField,
  type ModifierTarget,
  type PosCatalog,
  type PosFormat,
  type PosReceipt,
  type SheetData,
} from "@/lib/pos-import";
import { getImportedReceiptKeys, getPosImportSetup, importPosSales, type SavedPosFormat } from "@/app/actions/pos-import";

type Step = "upload" | "columns" | "match" | "preview" | "done";

const STEPS: { key: Step; title: string }[] = [
  { key: "upload", title: "Upload" },
  { key: "columns", title: "Columns" },
  { key: "match", title: "Match" },
  { key: "preview", title: "Preview" },
  { key: "done", title: "Done" },
];

const SKIP = "__skip__";
const NO_PAYMENT = "__none__";
const BATCH = 400;

const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });
const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const AMOUNT_LABEL: Record<AmountField, string> = { discount: "Discount", serviceCharge: "Service charge", tax: "Tax" };

// ─── Reading the file ─────────────────────────────────────────────────────────

async function readFile(file: File): Promise<SheetData | string> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  let raw: string[][];
  if (ext === "csv" || ext === "txt") {
    raw = parseCsv(await file.text());
  } else {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(await file.arrayBuffer());
    } catch {
      return "This file can't be read. Upload an Excel (XLSX) or CSV file.";
    }
    const ws = wb.worksheets[0];
    if (!ws) return "The file is empty.";
    raw = [];
    const pad = (n: number) => String(n).padStart(2, "0");
    ws.eachRow({ includeEmpty: true }, (row) => {
      const vals = Array.isArray(row.values) ? (row.values as unknown[]).slice(1) : [];
      raw.push(
        vals.map((v) => {
          if (v instanceof Date) {
            // Excel keeps dates in UTC: a date alone, or a date with its time.
            const d = `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
            const t = `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}:${pad(v.getUTCSeconds())}`;
            return v.getUTCFullYear() < 1901 ? t : t === "00:00:00" ? d : `${d} ${t}`;
          }
          if (v && typeof v === "object") {
            const o = v as { result?: unknown; text?: unknown; richText?: { text: string }[] };
            if (o.richText) return o.richText.map((r) => r.text).join("");
            return String(o.result ?? o.text ?? "");
          }
          return v == null ? "" : String(v);
        }),
      );
    });
  }
  const data = findHeader(raw);
  if (!data || !data.rows.length) return "No rows found in this file.";
  return data;
}

const distinctColumnValues = (data: SheetData, header: string | undefined, limit = 50) => {
  const i = header ? data.headers.indexOf(header) : -1;
  if (i < 0) return [];
  const set = new Set<string>();
  for (const r of data.rows) {
    const v = r[i]?.trim();
    if (v) set.add(v);
    if (set.size >= limit) break;
  }
  return [...set];
};

const sumBy = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((s, r) => s + f(r), 0);

// ─── Dialog ───────────────────────────────────────────────────────────────────

/**
 * Import sales from a POS export, whatever the POS: upload → map the columns
 * (guessed from the headers; a saved format is recognised and skips this) →
 * match POS products, modifiers and payment names to Machimoto's → preview per
 * day (receipts already imported are left out) → import. The format and the
 * matches are saved for next time.
 */
export function ImportSalesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ formats: SavedPosFormat[]; catalog: PosCatalog } | null>(null);
  const [data, setData] = useState<SheetData | null>(null);
  const [formatId, setFormatId] = useState<string | null>(null);
  const [format, setFormat] = useState<PosFormat | null>(null);
  /** Names matched before (in the saved format): the rest are new in this file. */
  const [known, setKnown] = useState<{ products: Set<string>; modifiers: Set<string>; payments: Set<string> }>({ products: new Set(), modifiers: new Set(), payments: new Set() });
  const [imported, setImported] = useState<Set<string>>(new Set());
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ added: number; skipped: number; days: number; entriesCreated: number; entriesUpdated: number } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setStep("upload");
    setError(null);
    setData(null);
    setFormat(null);
    setFormatId(null);
    setResult(null);
    setImported(new Set());
    setFieldErrors({});
    /* eslint-enable react-hooks/set-state-in-effect */
    getPosImportSetup().then((r) => {
      if (r.ok) setSetup({ formats: r.formats, catalog: r.catalog });
      else setError(r.error);
    });
  }, [open]);

  const receipts: PosReceipt[] = useMemo(
    () => (data && format && missingColumns(format.columns).length === 0 ? groupReceipts(data, format.columns, format.options) : []),
    [data, format],
  );
  const names = useMemo(() => (format ? distinctNames(receipts, format) : null), [receipts, format]);
  const resolved = useMemo(
    () => (format && setup ? resolveReceipts(receipts, format, setup.catalog) : null),
    [receipts, format, setup],
  );
  const days = useMemo(() => (resolved ? summarizeDays(resolved.receipts, imported) : []), [resolved, imported]);

  /** Fill in a suggestion for every name in the file not matched yet. */
  const withSuggestions = useCallback(
    (f: PosFormat, recs: PosReceipt[]): PosFormat => {
      if (!setup) return f;
      const n = distinctNames(recs, f);
      const products = { ...f.products };
      const modifiers = { ...f.modifiers };
      const payments = { ...f.payments };
      for (const name of n.products.keys()) if (!(name in products)) { const s = suggestProduct(name, setup.catalog); if (s) products[name] = s; }
      for (const name of n.modifiers.keys()) if (!(name in modifiers)) modifiers[name] = suggestModifier(name, setup.catalog);
      for (const name of n.payments.keys()) if (!(name in payments)) { const s = suggestPayment(name, setup.catalog); if (s !== undefined) payments[name] = s; }
      return { ...f, products, modifiers, payments };
    },
    [setup],
  );

  async function loadImported(id: string | null, recs: PosReceipt[]) {
    if (!id) { setImported(new Set()); return; }
    const dates = recs.map((r) => r.date).filter(Boolean) as string[];
    if (!dates.length) return;
    setChecking(true);
    const keys = await getImportedReceiptKeys(id, dates.reduce((a, b) => (a < b ? a : b)), dates.reduce((a, b) => (a > b ? a : b)));
    setImported(new Set(keys));
    setChecking(false);
  }

  async function takeFile(file: File) {
    setError(null);
    setReading(true);
    try {
      const sheet = await readFile(file);
      if (typeof sheet === "string") { setError(sheet); return; }
      if (!setup) { setError("Still loading. Try again in a moment."); return; }
      setData(sheet);
      // A saved format whose columns are all in this file (the one that maps most of them).
      const fit = setup.formats
        .filter((f) => formatFits(f.columns, sheet.headers))
        .sort((a, b) => Object.keys(b.columns).length - Object.keys(a.columns).length)[0];
      if (fit) {
        const { id, ...saved } = fit;
        const recs = groupReceipts(sheet, saved.columns, saved.options);
        const next = withSuggestions(saved, recs);
        setFormatId(id);
        setKnown({ products: new Set(Object.keys(saved.products)), modifiers: new Set(Object.keys(saved.modifiers)), payments: new Set(Object.keys(saved.payments)) });
        setFormat(next);
        await loadImported(id, recs);
        const n = distinctNames(recs, next);
        const isNew = [...n.products.keys()].some((x) => !(x in saved.products)) || [...n.payments.keys()].some((x) => !(x in saved.payments)) || [...n.modifiers.keys()].some((x) => !(x in saved.modifiers));
        setStep(isNew ? "match" : "preview");
        return;
      }
      const columns = guessColumns(sheet.headers);
      const dateCol = columns.date ? sheet.headers.indexOf(columns.date) : -1;
      setFormatId(null);
      setKnown({ products: new Set(), modifiers: new Set(), payments: new Set() });
      setFormat({
        name: "",
        columns,
        options: {
          dateFormat: guessDateFormat(dateCol >= 0 ? sheet.rows.slice(0, 200).map((r) => r[dateCol]) : []),
          statuses: guessStatuses(distinctColumnValues(sheet, columns.status)),
          once: guessOnce(sheet, columns),
        },
        products: {},
        modifiers: {},
        payments: {},
      });
      setImported(new Set());
      setStep("columns");
    } catch (e) {
      setError(e instanceof Error ? e.message : "This file can't be read.");
    } finally {
      setReading(false);
    }
  }

  function confirmColumns() {
    if (!format || !data || !setup) return;
    const errs: Record<string, string> = {};
    for (const f of POS_FIELDS) if (f.required && !format.columns[f.key]) errs[f.key] = `Choose the ${f.label.toLowerCase()} column`;
    if (!format.columns.price && !format.columns.gross) errs.price = "Choose the unit price or the line total column";
    const name = format.name.trim();
    if (!name) errs.name = "Name this format";
    else if (setup.formats.some((f) => f.id !== formatId && f.name.toLowerCase() === name.toLowerCase())) errs.name = "Another format already has this name";
    if (format.columns.status && !format.options.statuses.length) errs.statuses = "Choose at least one status to import";
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
    const recs = groupReceipts(data, format.columns, format.options);
    if (!recs.length) { setError("No receipts found with these columns."); return; }
    setFormat(withSuggestions({ ...format, name }, recs));
    setError(null);
    setStep("match");
    void loadImported(formatId, recs);
  }

  function confirmMatch() {
    if (!resolved) return;
    const p = resolved.problems;
    if (p.unmatchedProducts.length || p.unmatchedPayments.length || p.noVariant.length) {
      setError("Match every product and payment method first (see the ones marked to match).");
      return;
    }
    setError(null);
    setStep("preview");
  }

  async function runImport() {
    if (!format || !resolved) return;
    const keep = new Set(resolved.receipts.map((x) => x.key));
    const included = receipts.filter((r) => keep.has(r.key) && !imported.has(r.key));
    if (!included.length) { setError("Everything in this file is already imported."); return; }
    // Usual POS price of each product created on import, over the whole file.
    const newPrices: Record<string, number> = {};
    for (const [name, t] of Object.entries(format.products)) {
      if (t.productId !== NEW_PRODUCT) continue;
      const count = new Map<number, number>();
      for (const r of included) for (const l of r.lines) if (l.name === name && l.price > 0) count.set(l.price, (count.get(l.price) ?? 0) + l.qty);
      newPrices[name] = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
    }
    setError(null);
    let id = formatId;
    let f = format;
    const total = { added: 0, skipped: 0, entriesCreated: 0, entriesUpdated: 0 };
    setImporting({ done: 0, total: included.length });
    for (let i = 0; i < included.length; i += BATCH) {
      const res = await importPosSales({ formatId: id, format: f, receipts: included.slice(i, i + BATCH), newPrices });
      if (!res.ok) {
        setImporting(null);
        setError(i ? `${res.error} The first ${i} receipts were imported; upload the file again to add the rest.` : res.error);
        router.refresh();
        return;
      }
      id = res.formatId;
      f = res.format;
      total.added += res.added;
      total.skipped += res.skipped;
      total.entriesCreated += res.entriesCreated;
      total.entriesUpdated += res.entriesUpdated;
      setImporting({ done: Math.min(i + BATCH, included.length), total: included.length });
    }
    setFormatId(id);
    setFormat(f);
    setImporting(null);
    setResult({ ...total, days: new Set(included.map((r) => r.date)).size });
    setStep("done");
    router.refresh();
  }

  const update = (patch: Partial<PosFormat>) => setFormat((f) => (f ? { ...f, ...patch } : f));

  // ─── Steps ──────────────────────────────────────────────────────────────────

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step === "upload") {
    body = (
      <div style={stack("var(--mp-spacing-5)")}>
        <Text style={muted}>
          Upload the sales export from your POS, with one row per item sold. Any POS works: the first time, you show which column is which, and the next file
          in the same layout imports straight away. Receipts already imported are skipped.
        </Text>
        <ErpDropzone
          id="import-sales-file"
          accept=".xlsx,.csv"
          formats="XLSX and CSV"
          isMultiple={false}
          processing={reading || !setup}
          hideList
          isInvalid={!!error}
          onChange={(files) => { const file = files[0]; if (file) void takeFile(file); }}
          onRemove={() => {}}
        />
      </div>
    );
    footer = <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>;
  } else if (step === "columns" && format && data) {
    body = <ColumnsStep data={data} format={format} update={update} errors={fieldErrors} setErrors={setFieldErrors} />;
    footer = (
      <>
        <Button variant="ghost" onClick={() => { setStep("upload"); setData(null); }}>Back</Button>
        <Button onClick={confirmColumns}>Continue</Button>
      </>
    );
  } else if (step === "match" && format && names && setup && resolved) {
    body = <MatchStep format={format} update={update} names={names} catalog={setup.catalog} known={known} problems={resolved.problems} />;
    footer = (
      <>
        <Button variant="ghost" onClick={() => setStep("columns")}>Back</Button>
        <Button onClick={confirmMatch}>Continue</Button>
      </>
    );
  } else if (step === "preview" && format && resolved) {
    const toAdd = sumBy(days, (d) => d.receipts);
    body = <PreviewStep format={format} days={days} problems={resolved.problems} checking={checking} formatId={formatId} />;
    footer = (
      <>
        <Button variant="ghost" onClick={() => setStep("match")} isDisabled={!!importing}>Back</Button>
        {(toAdd > 0 || checking) && <Button onClick={runImport} isLoading={!!importing || checking}>
          {importing ? `Importing ${importing.done} of ${importing.total}` : `Import ${toAdd} receipt${toAdd === 1 ? "" : "s"}`}
        </Button>}
      </>
    );
  } else if (step === "done" && result) {
    body = (
      <Banner variant={result.added ? "success" : "warning"} title={result.added ? `${result.added} receipt${result.added === 1 ? "" : "s"} imported.` : "Nothing new to import."}>
        {result.added > 0 &&
          `${result.entriesCreated} new sales entr${result.entriesCreated === 1 ? "y" : "ies"}, ${result.entriesUpdated} added to. `}
        {result.skipped > 0 && `${result.skipped} receipt${result.skipped === 1 ? " was" : "s were"} already in and skipped. `}
        Matches are saved in the format &ldquo;{format?.name}&rdquo; for the next file.
      </Banner>
    );
    footer = <Button onClick={() => onOpenChange(false)}>Done</Button>;
  }

  const activeStep = STEPS.findIndex((s) => s.key === step) + 1;
  return (
    <Modal isOpen={open} onClose={() => !importing && onOpenChange(false)} size="2xl">
      <ModalContent>
        <ModalHeader>
          Import sales from POS
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={stack("var(--mp-spacing-5)")}>
            <Stepper steps={STEPS.map((s) => ({ title: s.title }))} activeStep={activeStep} />
            {error && <Banner variant="danger">{error}</Banner>}
            {body}
          </div>
        </ModalBody>
        {footer && (
          <ModalFooter>
            <ButtonGroup footer>{footer}</ButtonGroup>
          </ModalFooter>
        )}
      </ModalContent>
    </Modal>
  );
}

// ─── Columns ──────────────────────────────────────────────────────────────────

function ColumnsStep({
  data,
  format,
  update,
  errors,
  setErrors,
}: {
  data: SheetData;
  format: PosFormat;
  update: (p: Partial<PosFormat>) => void;
  errors: Record<string, string>;
  setErrors: (fn: (e: Record<string, string>) => Record<string, string>) => void;
}) {
  const statusValues = useMemo(() => distinctColumnValues(data, format.columns.status), [data, format.columns.status]);
  const sample = (header?: string) => {
    const i = header ? data.headers.indexOf(header) : -1;
    if (i < 0) return "";
    return data.rows.find((r) => r[i]?.trim())?.[i] ?? "";
  };
  const setColumn = (key: string, header: string) => {
    const columns = { ...format.columns, [key]: header === SKIP ? undefined : header };
    if (header === SKIP) delete columns[key as keyof typeof columns];
    const patch: Partial<PosFormat> = { columns };
    if (key === "status") patch.options = { ...format.options, statuses: guessStatuses(distinctColumnValues(data, columns.status)) };
    update(patch);
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  return (
    <div style={stack("var(--mp-spacing-6)")}>
      <Text style={muted}>
        This file&apos;s layout is new. Check which column holds each detail (guessed from the column titles), then name the format so the next file in this layout
        is recognised.
      </Text>

      <div style={{ overflowX: "auto" }}>
        <Table boxed>
          <TableHead>
            <TableRow>
              {data.headers.map((h) => (
                <TableHeaderCell key={h} className="pxl-datatable__th--nowrap">{h}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {data.rows.slice(0, 3).map((r, i) => (
              <TableRow key={i}>
                {r.map((c, ci) => (
                  <TableCell key={ci} className="pxl-datatable__td--nowrap">{c || "—"}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--mp-spacing-6)" }}>
      <FormControl label="Format name" htmlFor="pos-format-name" isRequired isInvalid={!!errors.name} errorMessage={errors.name} helpText="Usually the POS name.">
        <Input
          id="pos-format-name"
          isInvalid={!!errors.name}
          value={format.name}
          onChange={(e) => { update({ name: e.target.value }); setErrors((x) => ({ ...x, name: "" })); }}
        />
      </FormControl>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--mp-spacing-5) var(--mp-spacing-6)" }}>
        {POS_FIELDS.map((f) => {
          const value = format.columns[f.key];
          const eg = sample(value);
          const err = errors[f.key];
          return (
            <FormControl
              key={f.key}
              label={f.label}
              htmlFor={`pos-col-${f.key}`}
              isRequired={f.required}
              isInvalid={!!err}
              errorMessage={err}
              helpText={eg ? `e.g. ${eg}` : f.help}
            >
              <Autocomplete
                id={`pos-col-${f.key}`}
                isFullWidth
                isInvalid={!!err}
                value={value ?? (f.required ? null : SKIP)}
                onChange={(v) => setColumn(f.key, v ?? SKIP)}
                options={[
                  ...(f.required ? [] : [{ value: SKIP, label: "Not in this file", dividerAfter: true }]),
                  ...data.headers.map((h) => ({ value: h, label: h })),
                ]}
              />
            </FormControl>
          );
        })}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--mp-spacing-5) var(--mp-spacing-6)" }}>
        <FormControl label="Date format" htmlFor="pos-date-format" helpText={sample(format.columns.date) ? `e.g. ${sample(format.columns.date)}` : undefined}>
          <Select
            id="pos-date-format"
            isFullWidth
            value={format.options.dateFormat}
            onChange={(e) => update({ options: { ...format.options, dateFormat: e.target.value as PosFormat["options"]["dateFormat"] } })}
            options={[
              { value: "dmy", label: "Day / month / year (31/12/2026)" },
              { value: "mdy", label: "Month / day / year (12/31/2026)" },
              { value: "ymd", label: "Year-month-day (2026-12-31)" },
            ]}
          />
        </FormControl>
        {format.columns.status && (
          <FormControl label="Statuses to import" isRequired isInvalid={!!errors.statuses} errorMessage={errors.statuses} helpText="Leave out voided, refunded or open bills.">
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--mp-spacing-2) var(--mp-spacing-5)" }}>
              {statusValues.map((s) => (
                <Checkbox
                  key={s}
                  label={s}
                  checked={format.options.statuses.includes(s)}
                  onChange={(e) => {
                    const statuses = e.target.checked ? [...format.options.statuses, s] : format.options.statuses.filter((x) => x !== s);
                    update({ options: { ...format.options, statuses } });
                    setErrors((x) => ({ ...x, statuses: "" }));
                  }}
                />
              ))}
            </div>
          </FormControl>
        )}
      </div>

      {AMOUNT_FIELDS.some((f) => format.columns[f]) && (
        <FormControl label="Receipt amounts" helpText="Tick an amount the POS repeats on every row of a receipt, so it's counted once. Leave unticked when each row has its own share.">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--mp-spacing-2) var(--mp-spacing-5)" }}>
            {AMOUNT_FIELDS.filter((f) => format.columns[f]).map((f) => (
              <Checkbox
                key={f}
                label={`${AMOUNT_LABEL[f]} repeated on every row`}
                checked={format.options.once.includes(f)}
                onChange={(e) =>
                  update({ options: { ...format.options, once: e.target.checked ? [...format.options.once, f] : format.options.once.filter((x) => x !== f) } })
                }
              />
            ))}
          </div>
        </FormControl>
      )}
    </div>
  );
}

// ─── Match ────────────────────────────────────────────────────────────────────

type MatchRow = { name: string; count: number; isNew: boolean; needs: boolean };

function MatchStep({
  format,
  update,
  names,
  catalog,
  known,
  problems,
}: {
  format: PosFormat;
  update: (p: Partial<PosFormat>) => void;
  names: { products: Map<string, number>; modifiers: Map<string, number>; payments: Map<string, number> };
  catalog: PosCatalog;
  known: { products: Set<string>; modifiers: Set<string>; payments: Set<string> };
  problems: ReturnType<typeof resolveReceipts>["problems"];
}) {
  const [tab, setTab] = useState<"products" | "modifiers" | "payments">("products");
  const [onlyNew, setOnlyNew] = useState(true);
  const noVariantNames = useMemo(() => new Set(problems.noVariant.map((x) => x.slice(x.indexOf(": ") + 2))), [problems.noVariant]);

  const rowsOf = (kind: "products" | "modifiers" | "payments"): MatchRow[] =>
    [...names[kind].entries()].map(([name, count]) => {
      const needs =
        kind === "products"
          ? !(name in format.products) || noVariantNames.has(name)
          : kind === "payments"
            ? !(name in format.payments)
            : false;
      return { name, count, isNew: !known[kind].has(name), needs };
    });
  const all = rowsOf(tab);
  const shown = onlyNew ? all.filter((r) => r.isNew || r.needs) : all;
  const sorted0 = [...shown].sort((a, b) => Number(b.needs) - Number(a.needs) || Number(b.isNew) - Number(a.isNew) || b.count - a.count);
  const { rows: sorted, sortHead } = useTableSort(sorted0, {
    name: { type: "text", value: (r) => r.name },
    count: { type: "number", value: (r) => r.count },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  const productOptions = useMemo(
    () => [
      { value: NEW_PRODUCT, label: "Create as archived product" },
      { value: SKIP, label: "Don't import", dividerAfter: true },
      ...catalog.products
        .filter((p) => !p.isAddon)
        .map((p) => ({ value: p.id, label: p.name, description: p.status === "archived" ? "Archived" : undefined }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ],
    [catalog.products],
  );
  const modifierOptions = useMemo(() => {
    const values = [...new Set(catalog.variants.flatMap((v) => v.values))].sort();
    return [
      { value: "ignore", label: "No charge (ignore)", dividerAfter: true },
      ...values.map((v) => ({ value: `v:${v}`, label: `Variant: ${v}` })),
      ...catalog.products
        .filter((p) => p.isAddon)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({ value: `a:${p.id}`, label: `Add-on: ${p.name}` })),
    ];
  }, [catalog]);
  const paymentOptions = [
    ...catalog.paymentMethods.map((m) => ({ value: m, label: m })),
    { value: NO_PAYMENT, label: "No payment (complimentary)" },
  ];

  const counts = (kind: "products" | "modifiers" | "payments") => {
    const r = rowsOf(kind);
    const n = r.filter((x) => x.needs).length;
    return n ? `${n} to match` : `${r.length}`;
  };

  const modValue = (m: ModifierTarget | undefined) => (!m || m.kind === "ignore" ? "ignore" : m.kind === "variant" ? `v:${m.value}` : `a:${m.productId}`);

  return (
    <div style={stack("var(--mp-spacing-5)")}>
      <Text style={muted}>
        Match what the POS calls each product, modifier and payment to yours. Suggestions are filled in; the matches are saved for the next file.
      </Text>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-5)", flexWrap: "wrap" }}>
        <SegmentedControl
          name="pos-match-tab"
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
          options={[
            { value: "products", label: `Products (${counts("products")})` },
            ...(names.modifiers.size ? [{ value: "modifiers", label: `Modifiers (${counts("modifiers")})` }] : []),
            ...(format.columns.payment ? [{ value: "payments", label: `Payments (${counts("payments")})` }] : []),
          ]}
        />
        <Checkbox label="New in this file only" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
        {tab === "products" && rowsOf("products").some((r) => !(r.name in format.products)) && (
          <span style={{ marginLeft: "auto" }}>
            <Button
              variant="secondary"
              onClick={() => {
                const products = { ...format.products };
                for (const name of names.products.keys()) if (!(name in products)) products[name] = { productId: NEW_PRODUCT, variantId: null };
                update({ products });
              }}
            >
              Create the rest as archived products
            </Button>
          </span>
        )}
      </div>
      {tab === "modifiers" && (
        <Text size="body-small" style={muted}>
          A variant modifier picks the variant sold (ICED → Iced). An add-on becomes its own line, priced from what the POS charged on top. Ignored modifiers
          add nothing; anything the POS charged for them stays on the product.
        </Text>
      )}
      {shown.length === 0 ? (
        <Text style={muted}>Everything here was matched before. Untick &ldquo;New in this file only&rdquo; to review.</Text>
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell style={{ width: "35%" }}>{sortHead("name", tab === "payments" ? "POS payment" : tab === "modifiers" ? "POS modifier" : "POS product")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("count", tab === "payments" ? "Receipts" : "Qty")}</TableHeaderCell>
                <TableHeaderCell>{tab === "payments" ? "Payment method" : tab === "modifiers" ? "Means" : "Product"}</TableHeaderCell>
                {tab === "products" && <TableHeaderCell>Variant</TableHeaderCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((r) => {
                const label = (
                  <TableCell>
                    {r.name || "(blank)"}
                    {r.needs ? (
                      <span style={{ display: "block" }}><Badge color="warning">To match</Badge></span>
                    ) : r.isNew ? (
                      <span style={{ display: "block" }}><Badge color="information">Suggested</Badge></span>
                    ) : null}
                  </TableCell>
                );
                if (tab === "products") {
                  const t = format.products[r.name];
                  const variants = t?.productId ? catalog.variants.filter((v) => v.productId === t.productId && v.isActive) : [];
                  return (
                    <TableRow key={r.name}>
                      {label}
                      <TableCell align="right">{r.count.toLocaleString("id-ID")}</TableCell>
                      <TableCell>
                        <Autocomplete
                          aria-label={`Product for ${r.name}`}
                          isFullWidth
                          isInvalid={r.needs && !t}
                          value={t ? t.productId ?? SKIP : null}
                          onChange={(v) => {
                            const products = { ...format.products };
                            if (v == null) delete products[r.name];
                            else {
                              const vs = catalog.variants.filter((x) => x.productId === v && x.isActive);
                              products[r.name] = { productId: v === SKIP ? null : v, variantId: vs[0]?.id ?? null };
                            }
                            update({ products });
                          }}
                          options={productOptions}
                        />
                      </TableCell>
                      <TableCell>
                        {variants.length > 0 ? (
                          <Select
                            aria-label={`Default variant for ${r.name}`}
                            isFullWidth
                            isInvalid={noVariantNames.has(r.name)}
                            value={t?.variantId ?? ""}
                            placeholder="Variant"
                            onChange={(e) => update({ products: { ...format.products, [r.name]: { productId: t!.productId, variantId: e.target.value || null } } })}
                            options={variants.map((v) => ({ value: v.id, label: v.values.join(" / ") }))}
                          />
                        ) : (
                          <Text as="span" style={muted}>—</Text>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                }
                if (tab === "modifiers") {
                  return (
                    <TableRow key={r.name}>
                      {label}
                      <TableCell align="right">{r.count.toLocaleString("id-ID")}</TableCell>
                      <TableCell>
                        <Autocomplete
                          aria-label={`What ${r.name} means`}
                          isFullWidth
                          value={modValue(format.modifiers[r.name])}
                          onChange={(v) => {
                            const next: ModifierTarget = !v || v === "ignore" ? { kind: "ignore" } : v.startsWith("v:") ? { kind: "variant", value: v.slice(2) } : { kind: "addon", productId: v.slice(2) };
                            update({ modifiers: { ...format.modifiers, [r.name]: next } });
                          }}
                          options={modifierOptions}
                        />
                      </TableCell>
                    </TableRow>
                  );
                }
                const pay = format.payments[r.name];
                return (
                  <TableRow key={r.name}>
                    {label}
                    <TableCell align="right">{r.count.toLocaleString("id-ID")}</TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Payment method for ${r.name}`}
                        isFullWidth
                        isInvalid={r.needs}
                        placeholder="Payment method"
                        value={r.name in format.payments ? pay ?? NO_PAYMENT : ""}
                        onChange={(e) => update({ payments: { ...format.payments, [r.name]: e.target.value === NO_PAYMENT ? null : e.target.value } })}
                        options={paymentOptions}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
    </div>
  );
}

// ─── Preview ──────────────────────────────────────────────────────────────────

function PreviewStep({
  format,
  days,
  problems,
  checking,
  formatId,
}: {
  format: PosFormat;
  days: ReturnType<typeof summarizeDays>;
  problems: ReturnType<typeof resolveReceipts>["problems"];
  checking: boolean;
  formatId: string | null;
}) {
  const { rows: sorted, sortHead } = useTableSort(days, {
    date: { type: "date", value: (d) => d.date },
    receipts: { type: "number", value: (d) => d.receipts },
    skipped: { type: "number", value: (d) => d.skipped },
    gross: { type: "number", value: (d) => d.gross },
    discount: { type: "number", value: (d) => d.discount },
    sc: { type: "number", value: (d) => d.serviceCharge },
    tax: { type: "number", value: (d) => d.tax },
    total: { type: "number", value: (d) => d.total },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);
  const toAdd = sumBy(days, (d) => d.receipts);
  const skipped = sumBy(days, (d) => d.skipped);
  const excluded = Object.entries(problems.excludedStatuses);
  const skippedProducts = Object.entries(problems.skippedProducts);
  const off = days.filter((d) => d.receipts && Math.abs(d.posGross - d.gross) > 1);
  const pays: Record<string, number> = {};
  for (const d of days) for (const [m, v] of Object.entries(d.payments)) pays[m] = (pays[m] ?? 0) + v;

  return (
    <div style={stack("var(--mp-spacing-5)")}>
      <Text style={muted}>
        Format &ldquo;{format.name}&rdquo;{formatId ? "" : " (new)"}. Each day goes into one sales entry, added to the day&apos;s earlier import if there is one. Stock
        isn&apos;t deducted.
      </Text>
      {skipped > 0 && toAdd > 0 && (
        <Banner variant="info">{`${skipped} receipt${skipped === 1 ? " is" : "s are"} already imported and will be skipped.`}</Banner>
      )}
      {toAdd === 0 && !checking && <Banner variant="warning">Everything in this file is already imported.</Banner>}
      {excluded.length > 0 && (
        <Banner variant="info" title="Left out by status">
          {excluded.map(([s, n]) => `${s}: ${n} receipt${n === 1 ? "" : "s"}`).join(", ")}
        </Banner>
      )}
      {skippedProducts.length > 0 && (
        <Banner variant="warning" title="Not imported (set to Don't import)">
          {skippedProducts.map(([s, n]) => `${s} (${n})`).join(", ")}
        </Banner>
      )}
      {problems.badDates.length > 0 && (
        <Banner variant="warning" title={`${problems.badDates.length} receipt${problems.badDates.length === 1 ? "" : "s"} with a date that can't be read, left out`}>
          Check the date format in Columns. {problems.badDates.slice(0, 5).join(", ")}
        </Banner>
      )}
      {off.length > 0 && (
        <Banner variant="warning" title="Gross differs from the POS on some days">
          {off.slice(0, 5).map((d) => `${formatDate(d.date)}: ${formatRp(d.gross)} here, ${formatRp(d.posGross)} on the POS`).join("; ")}
        </Banner>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(var(--mp-spacing-40), 1fr))", gap: "var(--mp-spacing-5)" }}>
        {[
          ["Receipts to add", toAdd.toLocaleString("id-ID")],
          ["Days", String(days.filter((d) => d.receipts).length)],
          ["Gross sales", formatRp(sumBy(days, (d) => d.gross))],
          ["Discount", formatRp(sumBy(days, (d) => d.discount))],
          ["Total received", formatRp(sumBy(days, (d) => d.total))],
        ].map(([label, value]) => (
          <div key={label} style={stack("var(--mp-spacing-1)")}>
            <Text as="span" size="body-small" style={muted}>{label}</Text>
            <Text as="span" size="h3" weight="semiBold">{value}</Text>
          </div>
        ))}
      </div>
      {Object.keys(pays).length > 0 && (
        <Text size="body-small" style={muted}>
          {Object.entries(pays).map(([m, v]) => `${m} ${formatRp(v)}`).join(" · ")}
        </Text>
      )}

      <div>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("receipts", "To add")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("skipped", "Already in")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("gross", "Gross")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("discount", "Discount")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("sc", "Service charge")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("tax", "Tax")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("total", "Total")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((d) => (
              <TableRow key={d.date}>
                <TableCell className="pxl-datatable__td--nowrap">{formatDate(d.date)}</TableCell>
                <TableCell align="right">{d.receipts}</TableCell>
                <TableCell align="right">{d.skipped || "—"}</TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(d.gross)}</TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(d.discount)}</TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(d.serviceCharge)}</TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(d.tax)}</TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(d.total)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {pagination}
      </div>
    </div>
  );
}
