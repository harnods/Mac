"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  FormRow,
  Autocomplete,
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormSection,
  Icon,
  Input,
  Radio,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tag,
  Textarea,
  Toggle,
  Tooltip,
  toast,
} from "@/pixel";
import { X } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { CategoryCombobox } from "./category-combobox";
import { UnitCombobox } from "./unit-combobox";
import { ItemPhotoField } from "./item-photo-field";
import { parseDecimal } from "@/lib/units";
import { createProductItem, updateProductItem } from "@/app/actions/inventory";
import type { Item } from "@/lib/supabase/types";
import type { SetProductEntry, ProductFormData } from "@/app/actions/inventory";

const NAME_MAX = 120;
const DESCRIPTION_MAX = 2000;
/** Down to the first field: the section title (h2, 28px line) + its 12px gap. */
const PHOTO_OFFSET = "calc(28px + var(--mp-spacing-3))";

const STATION_OPTIONS = [
  { value: "bar", label: "Bar" },
  { value: "kitchen", label: "Kitchen" },
];

type ProductKind = "ala_carte" | "set";

type Props = {
  categories: { id: string; name: string }[];
  units: string[];
  products: ProductFormData["products"];
  item?: Item & { product_kind?: string };
  setProducts?: SetProductEntry[];
  unitLocked?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
};

/** Create / edit form for products (à la carte or set). */
export function ProductForm({
  categories,
  units: initialUnits,
  products,
  item,
  setProducts: initialSetProducts = [],
  unitLocked = false,
  onSuccess,
  onCancel,
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [submitting, setSubmitting] = useState<"active" | "draft" | null>(null);

  const isEdit = !!item;
  const defaultKind = (item?.product_kind ?? "ala_carte") as ProductKind;

  const [productKind, setProductKind] = useState<ProductKind>(defaultKind);
  const [name, setName] = useState(item?.name ?? "");
  const [sku, setSku] = useState((item as (Item & { sku?: string | null }) | undefined)?.sku ?? "");
  const [description, setDescription] = useState(
    (item as (Item & { description?: string | null }) | undefined)?.description ?? "",
  );
  const [categoryId, setCategoryId] = useState<string | null>(item?.category_id ?? null);
  const [unit, setUnit] = useState(productKind === "set" ? "set" : (item?.unit ?? "pcs"));
  const [units, setUnits] = useState(initialUnits);

  const [setProducts, setSetProducts] = useState<SetProductEntry[]>(initialSetProducts);

  const itemAny = item as
    | (Item & { is_sellable?: boolean; sell_price?: number | null; is_addon?: boolean; station?: "bar" | "kitchen" | null })
    | undefined;
  const [isSellable, setIsSellable] = useState(itemAny?.is_sellable ?? false);
  const [sellPrice, setSellPrice] = useState(itemAny?.sell_price != null ? String(itemAny.sell_price) : "");
  const [isAddon, setIsAddon] = useState(itemAny?.is_addon ?? false);
  const [station, setStation] = useState<"bar" | "kitchen">(itemAny?.station ?? "bar");
  const [imageUrl, setImageUrl] = useState<string | null>(item?.image_url ?? null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newItemFolder] = useState(() => item?.id ?? crypto.randomUUID());

  const [errors, setErrors] = useState<{ name?: string; setProducts?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function handleKindChange(kind: ProductKind) {
    setProductKind(kind);
    if (kind === "set") setUnit("set");
    else setUnit(item?.unit ?? "pcs");
  }

  function addSetProduct(id: string | null) {
    if (!id) return;
    if (!setProducts.find((p) => p.id === id)) {
      setSetProducts((prev) => [...prev, { id, qty: 1 }]);
    }
    setErrors((x) => ({ ...x, setProducts: undefined }));
  }

  function removeSetProduct(id: string) {
    setSetProducts((prev) => prev.filter((p) => p.id !== id));
  }

  function updateSetProductQty(id: string, qty: number) {
    setSetProducts((prev) => prev.map((p) => (p.id === id ? { ...p, qty } : p)));
  }

  function handleSubmit(targetStatus: "active" | "draft") {
    if (targetStatus === "active") {
      const next: typeof errors = {};
      if (!name.trim()) next.name = "You must fill in name";
      if (productKind === "set" && setProducts.length === 0) {
        next.setProducts = "You must select at least one product";
      }
      setErrors(next);
      if (next.name || next.setProducts) return;
    }
    setServerError(null);
    setSubmitting(targetStatus);

    start(async () => {
      const payload = {
        name: name.trim(),
        category_id: categoryId,
        product_kind: productKind,
        unit: productKind === "set" ? "set" : unit,
        status: targetStatus,
        is_sellable: isSellable,
        sell_price: isSellable && sellPrice.trim() ? parseDecimal(sellPrice) : null,
        is_addon: isAddon,
        station,
        image_url: imageUrl,
        description: description.trim() || null,
        sku: sku.trim() || null,
        set_products: productKind === "set" ? setProducts : [],
      };

      const res = isEdit ? await updateProductItem(item!.id, payload) : await createProductItem(payload);

      setSubmitting(null);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(targetStatus === "draft" ? "Saved as draft" : isEdit ? "Saved" : "Product created");
      router.refresh();
      if (onSuccess) onSuccess();
      else router.push(`/inventory/products`);
    });
  }

  const selectedSetProducts = products.filter((p) => setProducts.find((s) => s.id === p.id));
  const availableProducts = products.filter((p) => !setProducts.find((s) => s.id === p.id));
  const productLabel = (p: { name: string; itemType?: string }) =>
    p.itemType === "prep_item" ? `${p.name} (prep)` : p.name;

  return (
    // Like the crew form: the form keeps its 6 columns, the photo sits to its
    // right, level with the first field.
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "var(--mp-spacing-8)" }}>
    <FormLayout
      style={{ flex: "1 1 var(--form-max-width)" }}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        handleSubmit("active");
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Product info">
        <FormControl label="Type">
          <div style={{ display: "flex", gap: "var(--mp-spacing-6)" }}>
            {(["ala_carte", "set"] as const).map((k) => (
              <Radio
                key={k}
                name="product_kind"
                value={k}
                label={k === "ala_carte" ? "Ala carte" : "Set"}
                checked={productKind === k}
                onChange={() => handleKindChange(k)}
                disabled={isEdit && unitLocked}
              />
            ))}
          </div>
        </FormControl>

        <FormControl
          label="Name"
          htmlFor="product-name"
          isRequired
          isInvalid={!!errors.name}
          errorMessage={errors.name}
          maxLength={NAME_MAX}
          valueLength={name.length}
        >
          <Input
            id="product-name"
            isFullWidth
            maxLength={NAME_MAX}
            isInvalid={!!errors.name}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((x) => ({ ...x, name: undefined }));
            }}
          />
        </FormControl>

        {/* Optional stock-keeping code, unique per item. Half the form, like other short fields. */}
        <FormRow>
          <FormControl label="SKU" htmlFor="product-sku" helpText="Must be unique.">
            <Input
              id="product-sku"
              isFullWidth
              maxLength={60}
              value={sku}
              onChange={(e) => setSku(e.target.value)}
            />
          </FormControl>
        </FormRow>

        <FormControl
          label="Description"
          htmlFor="product-description"
          maxLength={DESCRIPTION_MAX}
          valueLength={description.length}
        >
          <Textarea
            id="product-description"
            isFullWidth
            rows={3}
            maxLength={DESCRIPTION_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormControl>

        <FormControl label="Category" htmlFor="product-category">
          <CategoryCombobox
            id="product-category"
            categories={categories}
            value={categoryId}
            onChange={setCategoryId}
            catType="product"
          />
        </FormControl>

        <FormControl label="Unit" htmlFor="product-unit">
          {productKind === "set" ? (
            <Input id="product-unit" isFullWidth value="set" readOnly disabled />
          ) : (
            <UnitCombobox
              id="product-unit"
              units={units}
              onUnitsChange={setUnits}
              value={unit}
              onChange={setUnit}
              isDisabled={unitLocked}
            />
          )}
        </FormControl>

      </FormSection>

      <FormSection title="Sales">
        {/* Every product has a station (add and edit alike), on the menu or not. */}
        <FormControl label="Station" htmlFor="station" helpText="The order docket prints at this station's printer.">
          <Select
            id="station"
            isFullWidth
            value={station}
            onChange={(e) => setStation(e.target.value as "bar" | "kitchen")}
            options={STATION_OPTIONS}
          />
        </FormControl>
        <Toggle
          id="sellable"
          label="Show on the order menu"
          description="Customers can order this product."
          checked={isSellable}
          onChange={(e) => setIsSellable(e.target.checked)}
        />
        {isSellable && (
          <>
            <FormControl label="Selling price" htmlFor="sell-price">
              <Input
                id="sell-price"
                inputMode="decimal"
                autoComplete="off"
                prefix="Rp"
                isFullWidth
                value={sellPrice}
                onChange={(e) => setSellPrice(cleanDecimal(e.target.value))}
              />
            </FormControl>
          </>
        )}

        <Toggle
          id="addon"
          label="Sell as add-on (extra topping/side offered on other products)"
          checked={isAddon}
          onChange={(e) => setIsAddon(e.target.checked)}
        />

        {productKind === "set" && (
          <FormControl
            label="Included products"
            isRequired
            isInvalid={!!errors.setProducts}
            errorMessage={errors.setProducts}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
              {selectedSetProducts.length > 0 && (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Product</TableHeaderCell>
                      <TableHeaderCell align="right">Qty</TableHeaderCell>
                      <TableHeaderCell aria-label="Remove" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedSetProducts.map((p) => {
                      const entry = setProducts.find((s) => s.id === p.id)!;
                      return (
                        <TableRow key={p.id}>
                          <TableCell>
                            <span
                              style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}
                            >
                              {p.name}
                              {p.itemType === "prep_item" && <Tag size="sm">prep</Tag>}
                            </span>
                          </TableCell>
                          <TableCell align="right">
                            <Input
                              inputMode="numeric"
                              autoComplete="off"
                              aria-label={`Qty of ${p.name}`}
                              value={String(entry.qty)}
                              onChange={(e) =>
                                updateSetProductQty(p.id, parseDecimal(cleanDecimal(e.target.value, true)) || 1)
                              }
                              style={{ maxWidth: "var(--mp-spacing-24)", textAlign: "right" }}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <Tooltip content="Remove">
                              <Button
                                type="button"
                                variant="ghost"
                                iconOnly
                                aria-label={`Remove ${p.name}`}
                                onClick={() => removeSetProduct(p.id)}
                              >
                                <Icon size="sm">
                                  <X />
                                </Icon>
                              </Button>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
              <Autocomplete
                aria-label="Add product"
                placeholder="Add product"
                value={null}
                onChange={addSetProduct}
                options={availableProducts.map((p) => ({ value: p.id, label: productLabel(p) }))}
                emptyText="No products available."
                isInvalid={!!errors.setProducts}
              />
            </div>
          </FormControl>
        )}
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => (onCancel ? onCancel() : router.back())}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="secondary"
          isLoading={pending && submitting === "draft"}
          onClick={() => handleSubmit("draft")}
        >
          Save as draft
        </Button>
        <Button type="submit" isLoading={(pending && submitting === "active") || uploadingImage}>
          {isEdit ? "Save changes" : "Save"}
        </Button>
      </FormActions>
    </FormLayout>
    <div style={{ paddingTop: PHOTO_OFFSET }}>
      <ItemPhotoField
        compact
        imageUrl={imageUrl}
        onChange={setImageUrl}
        folder={newItemFolder}
        helpText="Shown on the order menu."
        onUploadingChange={setUploadingImage}
      />
    </div>
    </div>
  );
}
