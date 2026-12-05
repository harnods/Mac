"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  FormControl,
  FormRow,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  toast,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { UnitCombobox } from "@/components/inventory/unit-combobox";
import { createItemUnitConversion, deleteItemUnitConversion } from "@/app/actions/inventory";
import { compatibleUnits, formatNum, parseDecimal } from "@/lib/units";
import type { UnitCode } from "@/lib/supabase/types";
import { DetailTableEmpty, DetailTableStack, DetailTableToolbar } from "./detail-table-parts";

export type UnitConversionRow = {
  id: string;
  from_unit: UnitCode;
  factor: number;
  to_unit: UnitCode;
};

/** "Unit conversions" tab on the ingredient detail page. */
export function UnitConversionsPanel({
  itemId,
  itemUnit,
  conversions,
  canEdit,
  units = [],
}: {
  itemId: string;
  itemUnit: UnitCode;
  conversions: UnitConversionRow[];
  canEdit: boolean;
  /** Master unit codes for the conversion-unit picker (supports inline create). */
  units?: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [fromUnit, setFromUnit] = useState("");
  const [factor, setFactor] = useState("");
  const [toUnit, setToUnit] = useState<string>(itemUnit);
  const [unitList, setUnitList] = useState<string[]>(units);
  const [errors, setErrors] = useState<{ unit?: string; factor?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<UnitConversionRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Target unit can be the base unit / a group unit, OR an existing conversion
  // unit (nested chains, e.g. "1 karton = 12 box" where "1 box = 1000 ml").
  const toUnitOptions = [...new Set([...compatibleUnits(itemUnit), ...conversions.map((c) => c.from_unit)])];

  function close() {
    setOpen(false);
    setFromUnit("");
    setFactor("");
    setToUnit(itemUnit);
    setErrors({});
    setServerError(null);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const unit = fromUnit.trim().toLowerCase();
    const qty = parseDecimal(factor);
    const next: typeof errors = {};
    if (!unit) next.unit = "You must select conversion unit";
    if (!Number.isFinite(qty) || qty <= 0) next.factor = "Enter a quantity above 0";
    setErrors(next);
    if (next.unit || next.factor) return;

    startTransition(async () => {
      const res = await createItemUnitConversion({
        item_id: itemId,
        from_unit: unit,
        factor: qty,
        to_unit: toUnit,
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Unit conversion added");
      close();
      router.refresh();
    });
  }

  function closeDelete() {
    setDeleting(null);
    setDeleteError(null);
  }

  function handleDelete() {
    if (!deleting) return;
    const id = deleting.id;
    startTransition(async () => {
      const res = await deleteItemUnitConversion(id, itemId);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Unit conversion deleted");
      closeDelete();
      router.refresh();
    });
  }

  const needle = q.trim().toLowerCase();
  const filteredConversions = conversions.filter(
    (c) => c.from_unit.toLowerCase().includes(needle) || c.to_unit.toLowerCase().includes(needle),
  );
  const label = (c: UnitConversionRow) => `1 ${c.from_unit} = ${formatNum(Number(c.factor))} ${c.to_unit}`;
  const { rows: sorted, sortHead } = useTableSort(filteredConversions, {
    conversion: { type: "text", value: label },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <DetailTableStack>
      <DetailTableToolbar
        query={q}
        onQuery={setQ}
        label="Search conversions"
        actions={
          canEdit ? (
            <Button variant="tertiary" onClick={() => setOpen(true)}>
              Add unit conversion
            </Button>
          ) : undefined
        }
      />

      {filteredConversions.length === 0 ? (
        <DetailTableEmpty>
          {conversions.length === 0 ? "No unit conversions yet." : "No matching conversions."}
        </DetailTableEmpty>
      ) : (
        <div>
          <Table packed="beforeLast">
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("conversion", "Conversion")}</TableHeaderCell>
                {canEdit && <TableHeaderCell aria-label="Actions" />}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((conversion) => (
                <TableRow key={conversion.id}>
                  <TableCell>{label(conversion)}</TableCell>
                  {canEdit && (
                    <TableCell align="right">
                      <RowActions
                        label={`Actions for ${conversion.from_unit} conversion`}
                        groups={[[{ label: "Delete", onClick: () => setDeleting(conversion) }]]}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}

      {canEdit && (
        <Modal isOpen={open} onClose={close} size="md">
          <ModalContent>
            <ModalHeader>
              Add unit conversion
              <ModalCloseButton />
            </ModalHeader>
            <form onSubmit={handleSubmit} noValidate>
              <ModalBody>
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                  {serverError && <Banner variant="danger">{serverError}</Banner>}
                  <FormControl
                    label="Conversion unit"
                    htmlFor="uc-from"
                    isRequired
                    isInvalid={!!errors.unit}
                    errorMessage={errors.unit}
                  >
                    <UnitCombobox
                      id="uc-from"
                      units={unitList}
                      onUnitsChange={setUnitList}
                      value={fromUnit}
                      onChange={(v) => {
                        setFromUnit(v);
                        setErrors((x) => ({ ...x, unit: undefined }));
                      }}
                      isInvalid={!!errors.unit}
                    />
                  </FormControl>
                  <FormRow>
                    <FormControl
                      label="Quantity"
                      htmlFor="uc-factor"
                      isRequired
                      isInvalid={!!errors.factor}
                      errorMessage={errors.factor}
                    >
                      <Input
                        id="uc-factor"
                        inputMode="decimal"
                        autoComplete="off"
                        isFullWidth
                        isInvalid={!!errors.factor}
                        value={factor}
                        onChange={(e) => {
                          setFactor(cleanDecimal(e.target.value));
                          setErrors((x) => ({ ...x, factor: undefined }));
                        }}
                      />
                    </FormControl>
                    <FormControl label="Unit" htmlFor="uc-to">
                      <Select
                        id="uc-to"
                        isFullWidth
                        value={toUnit}
                        onChange={(e) => setToUnit(e.target.value)}
                        options={toUnitOptions.map((u) => ({ value: u, label: u }))}
                      />
                    </FormControl>
                  </FormRow>
                  <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
                    1 {fromUnit || "unit"} = {factor.trim() || "0"} {toUnit}
                  </Text>
                </div>
              </ModalBody>
              <ModalFooter>
                <ButtonGroup footer>
                  <Button type="button" variant="ghost" onClick={close}>
                    Cancel
                  </Button>
                  <Button type="submit" isLoading={pending}>
                    Save
                  </Button>
                </ButtonGroup>
              </ModalFooter>
            </form>
          </ModalContent>
        </Modal>
      )}

      <DeleteConfirmModal
        isOpen={!!deleting}
        onClose={closeDelete}
        onConfirm={handleDelete}
        isLoading={pending}
        object="unit conversion"
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            {deleting ? `${label(deleting)} will be removed from this ingredient.` : null}
          </div>
        }
      />
    </DetailTableStack>
  );
}
