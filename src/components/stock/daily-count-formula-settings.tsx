"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DatePicker,
  DeleteConfirmModal,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerFooter,
  DrawerHeader,
  FormControl,
  Icon,
  InfoList,
  Input,
  PageTabs,
  RowActions,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  Text,
  Tooltip,
  badgeColor,
  toast,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { CircleMinus } from "@/pixel/icons";
import { formatDate } from "@/lib/format";
import {
  attributeKey,
  formulaHistory,
  formulaOn,
  formulaText,
  type DailyCountFormula,
  type FormulaAttribute,
  type FormulaSign,
} from "@/lib/daily-count";
import { deleteDailyCountFormula, saveDailyCountFormula } from "@/app/actions/daily-count-formula";

type FormulaWithUse = DailyCountFormula & { usedBy: number };

const SIGN_OPTIONS = [
  { value: "add", label: "Add" },
  { value: "subtract", label: "Subtract" },
];
const signLabel = (sign: FormulaSign) => (sign === "add" ? "Add" : "Subtract");

/** The formula, set apart in a quiet box. */
export function FormulaBox({ attributes }: { attributes: FormulaAttribute[] }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-1)",
        padding: "var(--mp-spacing-3) var(--mp-spacing-4)",
        borderRadius: "var(--mp-radii-md)",
        border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default-subtle)",
        background: "var(--mp-colors-background-neutral-subtle)",
      }}
    >
      <Text as="span" size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
        Formula
      </Text>
      <Text as="span" weight="semiBold">
        {formulaText(attributes)}
      </Text>
      <Text as="span" weight="semiBold">
        Variance = Counted qty − Expected closing
      </Text>
    </div>
  );
}

/** Settings > Daily stock count: the formula in effect, and its changelog. */
export function DailyCountFormulaSettings({
  formulas,
  today,
  canEdit,
}: {
  formulas: FormulaWithUse[];
  today: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"details" | "changelog">("details");
  const [toDelete, setToDelete] = useState<FormulaWithUse | null>(null);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const current = formulaOn(formulas, today);
  const history = formulaHistory(formulas, today);
  const newestFirst = [...history].reverse();
  const { rows: sorted, sortHead } = useTableSort(newestFirst, {
    effective: { type: "date", value: (row) => row.start },
    formula: { type: "text", value: (row) => formulaText((row.formula as FormulaWithUse).attributes) },
    status: { type: "text", value: (row) => (row.active ? "Active" : row.start > today ? "Scheduled" : "Inactive") },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <PageTabs>
        <Tabs
          hasBorder={false}
          value={tab}
          onChange={(v) => setTab(v as "details" | "changelog")}
          items={[
            { value: "details", label: "Formula details" },
            { value: "changelog", label: "Changelog" },
          ]}
        />
      </PageTabs>

      {tab === "details" ? (
        current ? (
          // The details take 6 grid columns; the attribute lines run to that edge.
          <div style={{ maxWidth: "var(--form-max-width)" }}>
          <InfoList
            rows={[
              {
                label: "Attributes",
                value: current.attributes.length ? (
                  // A plain list, one attribute per line with its effect.
                  <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
                    {current.attributes.map((a) => (
                      <Text
                        as="span"
                        key={a.key}
                        style={{
                          padding: "var(--mp-spacing-1) 0",
                          borderBottom: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
                        }}
                      >
                        {a.label}{" "}
                        <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>
                          · {signLabel(a.sign)}
                        </Text>
                      </Text>
                    ))}
                  </div>
                ) : (
                  "None"
                ),
              },
              {
                label: "Formula",
                value: (
                  <div>
                    <FormulaBox attributes={current.attributes} />
                  </div>
                ),
              },
              { label: "Effective date", value: formatDate(current.effective_date) },
            ]}
          />
          </div>
        ) : (
          <Text>No formula yet.</Text>
        )
      ) : (
        <div>
          <Table packed="beforeLast">
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("effective", "Effective date")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("formula", "Formula")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((row) => {
                const f = row.formula as FormulaWithUse;
                return (
                  <TableRow key={f.id}>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {row.end ? `${formatDate(row.start)} – ${formatDate(row.end)}` : `From ${formatDate(row.start)}`}
                    </TableCell>
                    <TableCell>{formulaText(f.attributes)}</TableCell>
                    <TableCell>
                      {row.active ? (
                        <Badge color={badgeColor("active")}>Active</Badge>
                      ) : row.start > today ? (
                        <Badge color={badgeColor("draft")}>Scheduled</Badge>
                      ) : (
                        <Badge color={badgeColor("inactive")}>Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {/* Only a version no count uses (and not the only one) can be deleted. */}
                      {canEdit && f.usedBy === 0 && formulas.length > 1 && (
                        <RowActions
                          label="Actions for formula"
                          groups={[
                            [
                              {
                                label: "Delete",
                                onClick: () => {
                                  setDeleteError(null);
                                  setToDelete(f);
                                },
                              },
                            ],
                          ]}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}

      <DeleteConfirmModal
        isOpen={!!toDelete}
        object="formula"
        onClose={() => setToDelete(null)}
        title={`Delete the formula from ${toDelete ? formatDate(toDelete.effective_date) : ""}?`}
        description={deleteError ?? "No daily count uses it. The formula before it applies again from that date."}
        isLoading={deleting}
        onConfirm={() =>
          startDelete(async () => {
            if (!toDelete) return;
            const res = await deleteDailyCountFormula(toDelete.id);
            if (!res.ok) {
              setDeleteError(res.error);
              return;
            }
            toast.success("Formula deleted");
            setToDelete(null);
            router.refresh();
          })
        }
      />
    </div>
  );
}

type AttributeRow = { key: string | null; label: string; sign: FormulaSign };

/** Name | Effect | remove, the same columns for the header and every row. */
const ROW_GRID = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 140px 36px",
  alignItems: "center",
  gap: "var(--mp-spacing-2)",
} as const;

/** The page's Edit button and its drawer. */
export function EditDailyCountFormulaButton({ current, today }: { current: DailyCountFormula | null; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <DailyCountFormulaDrawer open={open} onOpenChange={setOpen} current={current} today={today} />
    </>
  );
}

function DailyCountFormulaDrawer({
  open,
  onOpenChange,
  current,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: DailyCountFormula | null;
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [effectiveDate, setEffectiveDate] = useState(today);
  const [rows, setRows] = useState<AttributeRow[]>([]);
  const [dateError, setDateError] = useState<string | null>(null);
  const [rowsError, setRowsError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  // Re-seed from the formula in effect each time the drawer opens.
  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- re-seed the form on open */
    setEffectiveDate(today);
    setRows((current?.attributes ?? []).map((a) => ({ key: a.key, label: a.label, sign: a.sign })));
    setDateError(null);
    setRowsError(null);
    setServerError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, current, today]);

  const close = () => onOpenChange(false);
  const update = (i: number, patch: Partial<AttributeRow>) => {
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setRowsError(null);
  };

  // Existing attributes keep their key (so earlier counts keep their numbers).
  function toAttributes(): FormulaAttribute[] {
    const taken = rows.flatMap((r) => (r.key ? [r.key] : []));
    return rows.map((r) => {
      if (r.key) return { key: r.key, label: r.label.trim(), sign: r.sign };
      const key = attributeKey(r.label.trim(), taken);
      taken.push(key);
      return { key, label: r.label.trim(), sign: r.sign };
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveDate) {
      setDateError("You must fill in effective date");
      return;
    }
    if (rows.some((r) => !r.label.trim())) {
      setRowsError("Every attribute needs a name");
      return;
    }
    setDateError(null);
    setServerError(null);
    start(async () => {
      const res = await saveDailyCountFormula({ effective_date: effectiveDate, attributes: toAttributes() });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Formula saved");
      close();
      router.refresh();
    });
  }

  const preview = rows.map((r) => ({ key: r.key ?? r.label, label: r.label.trim() || "…", sign: r.sign }));

  return (
    <Drawer isOpen={open} onClose={close} isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <DrawerHeader>
        Edit daily stock count formula
        <DrawerCloseButton onClose={close} />
      </DrawerHeader>
      <form onSubmit={handleSubmit} noValidate style={{ display: "contents" }}>
        <DrawerBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <FormControl
              label="Effective date"
              htmlFor="dcf-effective"
              isRequired
              isInvalid={!!dateError}
              errorMessage={dateError}
              helpText="Counts from this date use the new formula. Earlier counts keep theirs."
            >
              <DatePicker id="dcf-effective" value={effectiveDate} onChange={setEffectiveDate} isInvalid={!!dateError} />
            </FormControl>

            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
              <Text as="h3" size="h3" weight="semiBold">
                Attributes
              </Text>
              <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
                Opening − Sold is always the base. Each attribute adds to or subtracts from the expected closing.
              </Text>
              {rows.length > 0 && (
                // One header row for the labels, then one line per attribute.
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
                  <div style={{ ...ROW_GRID, color: "var(--mp-colors-text-default)" }}>
                    <Text as="span" size="label" weight="semiBold">
                      Name
                    </Text>
                    <Text as="span" size="label" weight="semiBold">
                      Effect
                    </Text>
                    <span />
                  </div>
                  {rows.map((row, i) => (
                    <div key={i} style={ROW_GRID}>
                      <Input
                        id={`dcf-label-${i}`}
                        aria-label={`Name of attribute ${i + 1}`}
                        // A newly added attribute starts typing straight away.
                        autoFocus={row.key === null && i === rows.length - 1}
                        isFullWidth
                        maxLength={40}
                        value={row.label}
                        isInvalid={!!rowsError && !row.label.trim()}
                        onChange={(e) => update(i, { label: e.target.value })}
                      />
                      <Select
                        id={`dcf-sign-${i}`}
                        aria-label={`Effect of ${row.label || `attribute ${i + 1}`}`}
                        isFullWidth
                        value={row.sign}
                        onChange={(e) => update(i, { sign: e.target.value as FormulaSign })}
                        options={SIGN_OPTIONS}
                      />
                      <Tooltip content="Remove attribute">
                        <Button
                          type="button"
                          variant="ghost"
                          iconOnly
                          aria-label={`Remove ${row.label || "attribute"}`}
                          onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}
                        >
                          <Icon size="sm">
                            <CircleMinus />
                          </Icon>
                        </Button>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              )}
              {rowsError && (
                <Text size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
                  {rowsError}
                </Text>
              )}
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRows((prev) => [...prev, { key: null, label: "", sign: "subtract" }])}
                >
                  Add attribute
                </Button>
              </div>
            </div>

            <FormulaBox attributes={preview} />
          </div>
        </DrawerBody>
        <DrawerFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" isLoading={pending}>
              Save changes
            </Button>
          </ButtonGroup>
        </DrawerFooter>
      </form>
    </Drawer>
  );
}
