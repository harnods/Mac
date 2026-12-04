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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tag,
  Text,
  Textarea,
  Toggle,
  Tooltip,
  toast,
} from "@/pixel";
import { CircleMinus, X } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { CategoryCombobox } from "./category-combobox";
import { UnitCombobox } from "./unit-combobox";
import { ItemPhotoField } from "./item-photo-field";
import { StationCombobox } from "./station-combobox";
import { DEFAULT_STATION, type Station } from "@/lib/stations";
import { parseDecimal } from "@/lib/units";
import { createProductItem, updateProductItem } from "@/app/actions/inventory";
import {
  ProductVariantsEditor,
  optionDrafts,
  validateVariants,
  variantDrafts,
  type OptionDraft,
  type VariantDraft,
  type VariantErrors,
} from "./product-variants-editor";
import type { ProductOption, ProductVariant } from "@/lib/product-variants";
import type { Item } from "@/lib/supabase/types";
import type { SetProductEntry, ProductFormData } from "@/app/actions/inventory";

const NAME_MAX = 120;
const DESCRIPTION_MAX = 2000;

type AddonRow = { id: string | null; price: string };



type ProductKind = "ala_carte" | "set";

type Props = {
  categories: { id: string; name: string }[];
  units: string[];
  products: ProductFormData["products"];
  item?: Item & { product_kind?: string };
  setProducts?: SetProductEntry[];
  /** For an add-on: the products it goes on, and its +price on each. */
  addonProducts?: { id: string; price: number }[];
  /** Variants: the product's options and saved combinations. */
  options?: ProductOption[];
  variants?: ProductVariant[];
  /** Attribute names used on other products. */
  attributeNames?: string[];
  stations: Station[];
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
  addonProducts: initialAddonProducts = [],
  options: initialOptions = [],
  variants: initialVariants = [],
  attributeNames = [],
  stations,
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
    | (Item & { is_sellable?: boolean; sell_price?: number | null; is_addon?: boolean; station?: string | null })
    | undefined;
  const [isSellable, setIsSellable] = useState(itemAny?.is_sellable ?? false);
  const [sellPrice, setSellPrice] = useState(itemAny?.sell_price != null ? String(itemAny.sell_price) : "");
  const [isAddon, setIsAddon] = useState(itemAny?.is_addon ?? false);
  // One add-on price for every product, or a price per product. Saved prices
  // that are all equal open as "same for all".
  const [addonSamePrice, setAddonSamePrice] = useState(
    () => initialAddonProducts.length === 0 || new Set(initialAddonProducts.map((r) => r.price)).size === 1,
  );
  const [addonPrice, setAddonPrice] = useState(() =>
    initialAddonProducts.length ? String(initialAddonProducts[0].price) : "",
  );
  const [addonRows, setAddonRows] = useState<AddonRow[]>(() =>
    initialAddonProducts.length
      ? initialAddonProducts.map((r) => ({ id: r.id, price: String(r.price) }))
      : [{ id: null, price: "" }],
  );
  const updateAddonRow = (i: number, patch: Partial<AddonRow>) => {
    setAddonRows((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setErrors((x) => ({ ...x, addon: undefined }));
  };
  const [station, setStation] = useState<string>(itemAny?.station ?? DEFAULT_STATION);
  const [imageUrl, setImageUrl] = useState<string | null>(item?.image_url ?? null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newItemFolder] = useState(() => item?.id ?? crypto.randomUUID());

  const [options, setOptions] = useState<OptionDraft[]>(() => optionDrafts(initialOptions));
  const [variants, setVariants] = useState<VariantDraft[]>(() => variantDrafts(initialVariants));
  const [variantErrors, setVariantErrors] = useState<VariantErrors>({});
  const [hasVariantsOn, setHasVariantsOn] = useState(initialOptions.length > 0);
  const [priceEach, setPriceEach] = useState(!!item?.variant_price_each);
  // Variants are for an à la carte product only (not a set, not an add-on).
  const canHaveVariants = productKind === "ala_carte" && !isAddon;
  const showVariants = canHaveVariants && hasVariantsOn;
  // With a price per variant the table holds the prices; no selling price field.
  const pricedPerVariant = showVariants && priceEach && variants.length > 0;

  const [errors, setErrors] = useState<{ name?: string; setProducts?: string; addon?: string }>({});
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
      if (isAddon && !addonRows.some((r) => r.id)) {
        next.addon = "You must select at least one product";
      }
      setErrors(next);
      const vErrors = showVariants ? validateVariants(options, variants, pricedPerVariant) : {};
      setVariantErrors(vErrors);
      if (next.name || next.setProducts || next.addon || Object.keys(vErrors).length) return;
    }
    setServerError(null);
    setSubmitting(targetStatus);

    start(async () => {
      const kept = showVariants ? options.filter((o) => o.name.trim() && o.values.length) : [];
      const payload = {
        options: kept.map((o) => ({ id: o.id, name: o.name.trim(), values: o.values })),
        variants: showVariants
          ? variants.map((v) => ({
              value_ids: v.value_ids,
              price: v.price.trim() ? parseDecimal(v.price) : null,
              is_active: v.is_active,
            }))
          : [],
        variant_price_each: pricedPerVariant,
        name: name.trim(),
        category_id: categoryId,
        product_kind: productKind,
        unit: productKind === "set" ? "set" : unit,
        status: targetStatus,
        // An add-on is not sold on its own: its price is set per product below.
        is_sellable: isAddon ? false : isSellable,
        sell_price: !isAddon && sellPrice.trim() ? parseDecimal(sellPrice) : null,
        is_addon: isAddon,
        station,
        image_url: imageUrl,
        description: description.trim() || null,
        sku: sku.trim() || null,
        set_products: productKind === "set" ? setProducts : [],
        addon_products: isAddon
          ? addonRows.flatMap((r) => {
              if (!r.id) return [];
              const price = addonSamePrice ? addonPrice : r.price;
              return [{ id: r.id, price: price.trim() ? parseDecimal(price) : 0 }];
            })
          : [],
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
    // The form keeps its 6 columns; the photo field sits to its right, level
    // with the first field (owner, 2026-12-03).
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "var(--mp-spacing-8)" }}>
    <FormLayout
      style={{ flex: "1 1 var(--form-max-width)" }}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        handleSubmit("active");
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      {/* One untitled section: product info and sales together (owner, 2026-12-03). */}
      <FormSection>
        <FormControl label="Type">
          <div style={{ display: "flex", gap: "var(--mp-spacing-6)" }}>
            {/* One choice (owner): an add-on is an à la carte item sold only on other products. */}
            {([
              ["ala_carte", "Ala carte"],
              ["set", "Set"],
              ["addon", "Add-on"],
            ] as const).map(([k, label]) => (
              <Radio
                key={k}
                name="product_kind"
                value={k}
                label={label}
                checked={(isAddon ? "addon" : productKind) === k}
                onChange={() => {
                  setIsAddon(k === "addon");
                  setErrors((x) => ({ ...x, addon: undefined }));
                  handleKindChange(k === "set" ? "set" : "ala_carte");
                }}
                // A product with stock history keeps its unit, so it cannot become or stop being a set.
                disabled={isEdit && unitLocked && (k === "set" || productKind === "set")}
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

        <FormRow>
          <FormControl label="Category" htmlFor="product-category">
            <CategoryCombobox
              id="product-category"
              categories={categories}
              value={categoryId}
              onChange={setCategoryId}
              catType="product"
            />
          </FormControl>
          {/* Every product has a station (add and edit alike), on the menu or not. */}
          <FormControl label="Station" htmlFor="station" helpText="The order docket prints at this station's printer.">
            <StationCombobox id="station" stations={stations} value={station} onChange={(v) => v && setStation(v)} />
          </FormControl>
        </FormRow>
        {/* An add-on has no own price or menu entry: it is priced per product below. */}
        {!isAddon && (
          <>
          <Toggle
            id="sellable"
            label="Show on the order menu"
            description="Customers can order this product."
            checked={isSellable}
            onChange={(e) => setIsSellable(e.target.checked)}
          />
          {/* The price is the product's own, on the menu or not (sales entries use it too). */}
          {!pricedPerVariant && (
          <FormRow>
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
          </FormRow>
          )}
          </>
        )}

        {canHaveVariants && (
          <Toggle
            id="has-variants"
            label="Variants"
            description="Sell this product in more than one way, like hot or iced, or in sizes."
            checked={hasVariantsOn}
            onChange={(e) => {
              setHasVariantsOn(e.target.checked);
              setVariantErrors({});
              // Turned on with nothing yet: start the first attribute.
              if (e.target.checked && options.length === 0) {
                setOptions([{ id: crypto.randomUUID(), name: "", values: [] }]);
              }
            }}
          />
        )}

        {isAddon && (
          // Each row: the product (half the width) and the extra it costs on it.
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            <FormControl label="Add-on price">
              <div style={{ display: "flex", gap: "var(--mp-spacing-6)" }}>
                <Radio
                  name="addon_price_mode"
                  value="same"
                  label="Same price for all products"
                  checked={addonSamePrice}
                  onChange={() => setAddonSamePrice(true)}
                />
                <Radio
                  name="addon_price_mode"
                  value="each"
                  label="Price per product"
                  checked={!addonSamePrice}
                  onChange={() => {
                    setAddonSamePrice(false);
                    // Start each product from the shared price.
                    setAddonRows((rows) => rows.map((r) => (r.price.trim() ? r : { ...r, price: addonPrice })));
                  }}
                />
              </div>
            </FormControl>
            {addonSamePrice && (
              <FormRow>
                <FormControl label="Price" htmlFor="addon-price">
                  <Input
                    id="addon-price"
                    inputMode="decimal"
                    autoComplete="off"
                    prefix="+Rp"
                    isFullWidth
                    value={addonPrice}
                    onChange={(e) => setAddonPrice(cleanDecimal(e.target.value))}
                  />
                </FormControl>
              </FormRow>
            )}
            {addonRows.map((row, i) => {
              const used = new Set(addonRows.filter((_, j) => j !== i).map((r) => r.id));
              const options = products
                .filter((p) => !p.isAddon && !used.has(p.id))
                .map((p) => ({ value: p.id, label: productLabel(p) }));
              const productName = products.find((p) => p.id === row.id)?.name ?? "product";
              return (
                <div key={i} style={{ display: "flex", alignItems: "flex-end", gap: "var(--mp-spacing-2)" }}>
                  {/* Same price: the product alone, half the width, the remove icon right after it. */}
                  <div style={addonSamePrice ? { flex: "0 1 calc((100% - var(--mp-spacing-6)) / 2)", minWidth: 0 } : { flex: 1, minWidth: 0 }}>
                    <FormRow columns={addonSamePrice ? 1 : 2}>
                      <FormControl
                        label="Product"
                        htmlFor={`addon-product-${i}`}
                        isInvalid={!!errors.addon && !row.id}
                      >
                        <Autocomplete
                          id={`addon-product-${i}`}
                          placeholder="Select product"
                          value={row.id}
                          onChange={(v) => updateAddonRow(i, { id: v })}
                          options={options}
                          emptyText="No products available."
                          isInvalid={!!errors.addon && !row.id}
                        />
                      </FormControl>
                      {!addonSamePrice && (
                      <FormControl label="Price" htmlFor={`addon-price-${i}`}>
                        <Input
                          id={`addon-price-${i}`}
                          inputMode="decimal"
                          autoComplete="off"
                          prefix="+Rp"
                          isFullWidth
                          value={row.price}
                          onChange={(e) => updateAddonRow(i, { price: cleanDecimal(e.target.value) })}
                        />
                      </FormControl>
                      )}
                    </FormRow>
                  </div>
                  <Tooltip content="Remove product">
                    <Button
                      type="button"
                      variant="ghost"
                      iconOnly
                      aria-label={`Remove ${productName}`}
                      onClick={() =>
                        setAddonRows((rows) => (rows.length > 1 ? rows.filter((_, j) => j !== i) : [{ id: null, price: "" }]))
                      }
                    >
                      <Icon size="sm">
                        <CircleMinus />
                      </Icon>
                    </Button>
                  </Tooltip>
                </div>
              );
            })}
            {errors.addon && (
              <Text size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
                {errors.addon}
              </Text>
            )}
            <div>
              <Button type="button" variant="secondary" onClick={() => setAddonRows((rows) => [...rows, { id: null, price: "" }])}>
                Add product
              </Button>
            </div>
          </div>
        )}

        {showVariants && (
          <ProductVariantsEditor
            options={options}
            variants={variants}
            priceEach={priceEach}
            sellPrice={sellPrice}
            attributeNames={attributeNames}
            errors={variantErrors}
            onChange={(o, v) => {
              setOptions(o);
              setVariants(v);
              setVariantErrors({});
            }}
            onPriceEachChange={(each) => {
              setPriceEach(each);
              setVariantErrors({});
            }}
          />
        )}

        {productKind === "set" && (
          <FormControl
            label="Included products"
            isRequired
            isInvalid={!!errors.setProducts}
            errorMessage={errors.setProducts}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
              {selectedSetProducts.length > 0 && (
                <Table packed="beforeLast" boxed>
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
    <div style={{ width: "var(--mp-sizes-72, 288px)" }}>
      <ItemPhotoField
        plain
        imageUrl={imageUrl}
        onChange={setImageUrl}
        folder={newItemFolder}
        helpText="Square image, up to 5MB."
        onUploadingChange={setUploadingImage}
      />
    </div>
    </div>
  );
}
