"use client";

import { useState, useCallback, useEffect, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import ExcelJS from "exceljs";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  ErpDropzone,
  FormControl,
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
  Textarea,
  useTableSort,
} from "@/pixel";
import { importItems, getExistingItemNames } from "@/app/actions/inventory";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug } from "@/lib/item-types";
import type { ImportRow, ConflictResolution } from "@/app/actions/inventory";

// ─── Types ────────────────────────────────────────────────────────────────────

type ParsedRow = ImportRow & {
  _rowNum: number;
  _errors: string[];
  _conflict: boolean;
  resolution: ConflictResolution;
};

type ColumnMapping = {
  name: string;      // required
  unit: string;      // required
  category: string;  // optional, "" = skip
};

type FileData = {
  headers: string[];
  rows: string[][];
};

type Step = "upload" | "map" | "preview" | "done";

type Props = {
  itemTypeSlug: ItemTypeSlug;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const SKIP = "__skip__";

// ─── File parsing ─────────────────────────────────────────────────────────────

async function readAndExtract(file: File): Promise<FileData | string> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  if (ext === "csv") {
    const text = await file.text();
    const csvRows = text
      .split(/\r?\n/)
      .map((line) => {
        const cells: string[] = [];
        let cur = "";
        let inQuote = false;
        for (let j = 0; j < line.length; j++) {
          const ch = line[j];
          if (inQuote) {
            if (ch === '"' && line[j + 1] === '"') { cur += '"'; j++; }
            else if (ch === '"') inQuote = false;
            else cur += ch;
          } else {
            if (ch === '"') inQuote = true;
            else if (ch === ",") { cells.push(cur.trim()); cur = ""; }
            else cur += ch;
          }
        }
        cells.push(cur.trim());
        return cells;
      })
      .filter((row) => row.some((c) => c !== ""));
    if (csvRows.length === 0) return "The file appears to be empty.";
    const tsvText = csvRows.map((r) => r.join("\t")).join("\n");
    return parsePastedText(tsvText);
  }

  const buffer = await file.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    return "Failed to parse file. Make sure it's a valid Excel or CSV file.";
  }

  const ws = wb.worksheets[0];
  if (!ws || ws.rowCount === 0) return "The file appears to be empty.";

  const raw: unknown[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals = Array.isArray(row.values)
      ? (row.values as unknown[]).slice(1)
      : [];
    raw.push(vals);
  });

  let headerIdx = -1;
  for (let i = 0; i < Math.min(10, raw.length); i++) {
    if (raw[i].some((c) => String(c ?? "").trim() !== "")) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return "The file appears to be empty.";

  const headers = raw[headerIdx]
    .map((h) => String(h ?? "").trim())
    .filter(Boolean);
  if (headers.length === 0) return "No columns found in the header row.";

  const rows: string[][] = [];
  for (let i = headerIdx + 1; i < raw.length; i++) {
    const r = raw[i];
    const cells = headers.map((_, ci) => String(r[ci] ?? "").trim());
    if (cells.some((c) => c !== "")) rows.push(cells);
  }

  if (rows.length === 0) return "No data rows found after the header row.";
  return { headers, rows };
}

// Parse text copied from Excel/Google Sheets (tab-separated)
function parsePastedText(text: string): FileData | string {
  const raw = text
    .split(/\r?\n/)
    .map((line) => line.split("\t").map((c) => c.trim()))
    .filter((row) => row.some((c) => c !== ""));

  if (raw.length === 0) return "Pasted content appears to be empty.";

  const colCount = Math.max(...raw.map((r) => r.length));

  // Detect header row: first row where every non-empty cell looks like a label
  // (not purely numeric). If ambiguous or only 1 row total, skip header detection.
  const looksLikeHeader = (row: string[]) =>
    row.some((c) => c !== "") &&
    row.every((c) => c === "" || isNaN(Number(c)));

  let headers: string[];
  let dataRows: string[][];

  if (raw.length > 1 && looksLikeHeader(raw[0])) {
    // First row is a header
    headers = raw[0].map((h, i) => h || `Column ${i + 1}`);
    dataRows = raw.slice(1);
  } else {
    // No header row — generate "Column 1", "Column 2", ...
    headers = Array.from({ length: colCount }, (_, i) => `Column ${i + 1}`);
    dataRows = raw;
  }

  const rows = dataRows.map((r) =>
    headers.map((_, ci) => r[ci]?.trim() ?? "")
  );

  return { headers, rows };
}

function guessMapping(
  headers: string[],
  hasCategories: boolean
): ColumnMapping {
  const lower = headers.map((h) => h.toLowerCase());
  const find = (aliases: string[]) => {
    for (const a of aliases) {
      const i = lower.indexOf(a);
      if (i !== -1) return headers[i];
    }
    return "";
  };
  return {
    name:     find(["name", "nama", "item", "item name", "product", "produk", "bahan", "ingredient", "supply"]),
    unit:     find(["unit", "satuan", "uom", "unit of measure"]),
    category: hasCategories ? find(["category", "kategori", "cat", "group", "grup", "kelompok"]) : "",
  };
}

function applyMapping(
  fileData: FileData,
  mapping: ColumnMapping,
  existingNames: Set<string>
): ParsedRow[] {
  const { headers, rows } = fileData;
  const idx = (col: string) => (col && col !== SKIP ? headers.indexOf(col) : -1);

  const nameIdx = idx(mapping.name);
  const unitIdx = idx(mapping.unit);
  const catIdx  = idx(mapping.category);

  return rows.map((r, i) => {
    const name     = nameIdx >= 0 ? r[nameIdx] : "";
    const unit     = unitIdx >= 0 ? r[unitIdx] : "";
    const category = catIdx  >= 0 ? r[catIdx]  : "";

    const row: ImportRow = { name, unit };
    if (category) row.category_name = category;

    const errs: string[] = [];
    if (!name.trim()) errs.push("Name is required");
    if (!unit.trim()) errs.push("Unit is required");

    const conflict = !!name.trim() && existingNames.has(name.trim().toLowerCase());

    return { ...row, _rowNum: i + 2, _errors: errs, _conflict: conflict, resolution: "skip" as ConflictResolution };
  });
}


// ─── Component ────────────────────────────────────────────────────────────────

const STEPS: { key: Step; title: string }[] = [
  { key: "upload", title: "Upload" },
  { key: "map", title: "Map" },
  { key: "preview", title: "Preview" },
  { key: "done", title: "Done" },
];

const RESOLUTION_LABEL: Record<ConflictResolution, string> = {
  skip: "Skip",
  overwrite: "Overwrite",
  add_new: "Add new",
};

const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });
const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };

/**
 * Import items from a spreadsheet: upload (file or paste) → map columns →
 * preview with per-row conflict choices → result. Errors show inline: a
 * danger Banner for file/server problems, field errors under the field.
 */
export function ImportItemsDialog({ itemTypeSlug, open, onOpenChange }: Props) {
  const config = ITEM_TYPE_CONFIG[itemTypeSlug];
  const router = useRouter();

  const [step, setStep]               = useState<Step>("upload");
  const [uploadMethod, setUploadMethod] = useState<"file" | "paste">("file");
  const [pasteText, setPasteText]     = useState("");
  const [fileData, setFileData]       = useState<FileData | null>(null);
  const [mapping, setMapping]         = useState<ColumnMapping>({ name: "", unit: "", category: "" });
  const [rows, setRows]               = useState<ParsedRow[]>([]);
  const [loadingConflicts, setLoadingConflicts] = useState(false);
  const [loading, setLoading]         = useState(false);
  const [reading, setReading]         = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [pasteError, setPasteError]   = useState<string | null>(null);
  const [mapErrors, setMapErrors]     = useState<{ name?: string; unit?: string }>({});
  const [importResult, setImportResult] = useState<{
    inserted: number;
    updated: number;
    skipped: string[];
    created: { categories: string[]; units: string[] };
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    // Reset the wizard each time it opens.
    /* eslint-disable react-hooks/set-state-in-effect */
    setStep("upload");
    setUploadMethod("file");
    setPasteText("");
    setFileData(null);
    setRows([]);
    setImportResult(null);
    setError(null);
    setPasteError(null);
    setMapErrors({});
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, itemTypeSlug]);

  function goTo(next: Step) {
    setError(null);
    setStep(next);
  }

  const processFile = useCallback(async (file: File) => {
    setError(null);
    setReading(true);
    try {
      const result = await readAndExtract(file);
      if (typeof result === "string") { setError(result); return; }
      setFileData(result);
      setMapping(guessMapping(result.headers, config.hasCategories));
      setMapErrors({});
      setStep("map");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to read file");
    } finally {
      setReading(false);
    }
  }, [config.hasCategories]);

  /** Parse pasted text and move on to mapping; false (with an inline error) when it can't. */
  function takePasted(text: string) {
    const result = parsePastedText(text);
    if (typeof result === "string") { setPasteError(result); return false; }
    setPasteError(null);
    setFileData(result);
    setMapping(guessMapping(result.headers, config.hasCategories));
    setMapErrors({});
    goTo("map");
    return true;
  }

  function handlePasteContinue() {
    if (!pasteText.trim()) { setPasteError("Paste some data first."); return; }
    takePasted(pasteText);
  }

  async function handleConfirmMapping() {
    if (!fileData) return;
    const next: typeof mapErrors = {};
    if (!mapping.name) next.name = "You must select the Name column";
    if (!mapping.unit) next.unit = "You must select the Unit column";
    setMapErrors(next);
    if (next.name || next.unit) return;
    setLoadingConflicts(true);
    const names = await getExistingItemNames(itemTypeSlug);
    const nameSet = new Set(names.map((n) => n.toLowerCase()));
    setRows(applyMapping(fileData, mapping, nameSet));
    setLoadingConflicts(false);
    goTo("preview");
  }

  const errorCount = rows.filter((r) => r._errors.length > 0).length;
  // rows with no errors that are either new, overwrite, or add_new (not skip)
  const validCount = rows.filter(
    (r) => r._errors.length === 0 && (!r._conflict || r.resolution !== "skip")
  ).length;
  const conflictCount = rows.filter((r) => r._errors.length === 0 && r._conflict).length;
  const cleanCount    = rows.filter((r) => r._errors.length === 0 && !r._conflict).length;
  const { rows: sortedRows, sortHead } = useTableSort(rows, {
    name: { type: "text", value: (r) => r.name },
    category: { type: "text", value: (r) => r.category_name },
    unit: { type: "text", value: (r) => r.unit },
  });

  async function handleImport() {
    const validRows = rows.filter((r) => r._errors.length === 0);
    // Was a disabled button; now it stays clickable and says why (rule/btn-no-disabled-validation).
    if (validRows.length === 0 || validCount === 0) { setError("No valid rows to import."); return; }

    setError(null);
    setLoading(true);
    const payload: ImportRow[] = validRows.map(({ name, category_name, unit, resolution }) => ({ name, category_name, unit, resolution }));
    const result = await importItems(itemTypeSlug, payload);
    setLoading(false);

    if (!result.ok) { setError(result.error); return; }
    setImportResult({ inserted: result.inserted, updated: result.updated, skipped: result.skipped, created: result.created });
    setStep("done");
    router.refresh();
  }

  function colSelect(field: keyof ColumnMapping, label: string, required = false) {
    const currentVal = mapping[field];
    const previewVal =
      currentVal && fileData
        ? fileData.rows[0]?.[fileData.headers.indexOf(currentVal)] ?? ""
        : "";
    const fieldError = field === "category" ? undefined : mapErrors[field];
    const id = `import-map-${field}`;
    return (
      <FormControl
        label={label}
        htmlFor={id}
        isRequired={required}
        isInvalid={!!fieldError}
        errorMessage={fieldError}
        helpText={previewVal ? `e.g. ${previewVal}` : undefined}
      >
        <Select
          id={id}
          isFullWidth
          isInvalid={!!fieldError}
          placeholder="Column"
          value={currentVal || (required ? "" : SKIP)}
          onChange={(e) => {
            const v = e.target.value;
            setMapping((m) => ({ ...m, [field]: v === SKIP ? "" : v }));
            if (field !== "category") setMapErrors((x) => ({ ...x, [field]: undefined }));
          }}
          options={[
            ...(required ? [] : [{ value: SKIP, label: "Skip" }]),
            ...(fileData?.headers ?? []).map((h) => ({ value: h, label: h })),
          ]}
        />
      </FormControl>
    );
  }

  const activeStep = STEPS.findIndex((s) => s.key === step) + 1;

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step === "upload") {
    body = (
      <div style={stack("var(--mp-spacing-5)")}>
        <SegmentedControl
          name="import-method"
          value={uploadMethod}
          onChange={(v) => { setUploadMethod(v as "file" | "paste"); setError(null); }}
          options={[
            { value: "file", label: "Upload file" },
            { value: "paste", label: "Paste from spreadsheet" },
          ]}
        />

        {uploadMethod === "file" ? (
          <ErpDropzone
            id="import-items-file"
            accept=".xlsx,.xls,.csv"
            formats="XLSX, XLS and CSV"
            isMultiple={false}
            processing={reading}
            hideList
            isInvalid={!!error}
            onChange={(files) => { const file = files[0]; if (file) processFile(file); }}
            onRemove={() => {}}
          />
        ) : (
          <FormControl
            label="Spreadsheet data"
            htmlFor="import-paste"
            helpText="Select and copy cells from Excel or Google Sheets (including the header row), then paste here."
            isInvalid={!!pasteError}
            errorMessage={pasteError}
          >
            <Textarea
              id="import-paste"
              isFullWidth
              isInvalid={!!pasteError}
              rows={8}
              value={pasteText}
              onChange={(e) => { setPasteText(e.target.value); setPasteError(null); }}
              onPaste={(e) => {
                // capture before React recycles the event
                const pasted = e.clipboardData.getData("text").trim();
                if (!pasted) return;
                if (takePasted(pasted)) setPasteText(pasted);
              }}
            />
          </FormControl>
        )}
      </div>
    );
    footer =
      uploadMethod === "file" ? (
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
      ) : (
        <>
          <Button variant="ghost" onClick={() => { setPasteText(""); setPasteError(null); }}>Clear</Button>
          <Button onClick={handlePasteContinue}>Continue</Button>
        </>
      );
  } else if (step === "map" && fileData) {
    body = (
      <div style={stack("var(--mp-spacing-5)")}>
        <Text size="body" style={muted}>
          Map your file&apos;s columns to the required fields. Missing categories and units will be created automatically.
        </Text>

        {/* File preview — first 2 rows */}
        <Table>
          <TableHead>
            <TableRow>
              {fileData.headers.map((h) => (
                <TableHeaderCell key={h}>{h}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {fileData.rows.slice(0, 2).map((r, i) => (
              <TableRow key={i}>
                {r.map((cell, ci) => (
                  <TableCell key={ci}>{cell || "—"}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {colSelect("name", "Name", true)}
        {config.hasCategories && colSelect("category", "Category")}
        {colSelect("unit", "Unit", true)}
      </div>
    );
    footer = (
      <>
        <Button variant="ghost" onClick={() => { goTo("upload"); setFileData(null); setPasteText(""); }}>
          Back
        </Button>
        <Button onClick={handleConfirmMapping} isLoading={loadingConflicts}>
          {`Preview ${fileData.rows.length} row${fileData.rows.length !== 1 ? "s" : ""}`}
        </Button>
      </>
    );
  } else if (step === "preview") {
    body = (
      <div style={stack("var(--mp-spacing-5)")}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", flexWrap: "wrap" }}>
          {cleanCount > 0 && <Badge color="completed">{cleanCount} new</Badge>}
          {conflictCount > 0 && (
            <Badge color="warning">
              {conflictCount} conflict{conflictCount !== 1 ? "s" : ""}: choose an action below
            </Badge>
          )}
          {errorCount > 0 && (
            <Text size="body-small" style={muted}>{errorCount} with errors (skipped)</Text>
          )}
          <span style={{ marginLeft: "auto" }}>
            <Button variant="secondary" onClick={() => goTo("map")}>Adjust mapping</Button>
          </span>
        </div>

        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
              <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
              {config.hasCategories && <TableHeaderCell>{sortHead("category", "Category")}</TableHeaderCell>}
              <TableHeaderCell>{sortHead("unit", "Unit")}</TableHeaderCell>
              <TableHeaderCell>Action</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sortedRows.map((row) => (
              <TableRow key={row._rowNum}>
                <TableCell align="right" className="pxl-datatable__index">{row._rowNum}</TableCell>
                <TableCell>{row.name || "—"}</TableCell>
                {config.hasCategories && <TableCell>{row.category_name || "—"}</TableCell>}
                <TableCell>{row.unit || "—"}</TableCell>
                <TableCell>
                  {row._errors.length > 0 ? (
                    <Text size="body" style={{ color: "var(--mp-colors-text-danger)" }}>
                      {row._errors.join("; ")}
                    </Text>
                  ) : row._conflict ? (
                    <SegmentedControl
                      name={`import-resolution-${row._rowNum}`}
                      value={row.resolution}
                      onChange={(v) =>
                        setRows((prev) => prev.map((r) => (r._rowNum === row._rowNum ? { ...r, resolution: v as ConflictResolution } : r)))
                      }
                      options={(["skip", "overwrite", "add_new"] as ConflictResolution[]).map((opt) => ({
                        value: opt,
                        label: RESOLUTION_LABEL[opt],
                      }))}
                    />
                  ) : (
                    "New"
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
    footer = (
      <>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button onClick={handleImport} isLoading={loading}>
          {`Import ${validCount} item${validCount !== 1 ? "s" : ""}`}
        </Button>
      </>
    );
  } else if (step === "done" && importResult) {
    const summary =
      [
        importResult.inserted > 0 && `${importResult.inserted} added`,
        importResult.updated > 0 && `${importResult.updated} overwritten`,
      ].filter(Boolean).join(", ") || "No items imported";
    body = (
      <div style={stack("var(--mp-spacing-5)")}>
        {importResult.inserted > 0 ? (
          <Banner variant="success" title={`${summary}.`}>
            {importResult.created.categories.length > 0 && (
              <Text size="body">New categories: {importResult.created.categories.join(", ")}</Text>
            )}
            {importResult.created.units.length > 0 && (
              <Text size="body">New units: {importResult.created.units.join(", ")}</Text>
            )}
          </Banner>
        ) : (
          <Banner variant="warning" title="No items were imported.">
            {importResult.skipped.length > 0
              ? `All ${importResult.skipped.length} row${importResult.skipped.length !== 1 ? "s" : ""} were skipped. See the reasons below.`
              : null}
          </Banner>
        )}

        {importResult.skipped.length > 0 && (
          <div style={stack("var(--mp-spacing-3)")}>
            <Text as="h3" size="h3" weight="semiBold">
              Skipped rows ({importResult.skipped.length})
            </Text>
            {importResult.skipped.map((s, i) => (
              <Text key={i} size="body" style={muted}>{s}</Text>
            ))}
          </div>
        )}
      </div>
    );
    footer = (
      <>
        {importResult.inserted === 0 && (
          <Button variant="secondary" onClick={() => goTo("map")}>Adjust mapping</Button>
        )}
        <Button onClick={() => onOpenChange(false)}>Done</Button>
      </>
    );
  }

  return (
    <Modal isOpen={open} onClose={() => onOpenChange(false)} size="xl">
      <ModalContent>
        <ModalHeader>
          Import {config.label.toLowerCase()}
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
