"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  Checkbox,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Input,
  Select,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { CategoryCombobox } from "./category-combobox";
import { LocationCombobox } from "./location-combobox";
import { UnitCombobox } from "./unit-combobox";
import { ItemPhotoField } from "./item-photo-field";
import { ITEM_TYPE_CONFIG } from "@/lib/item-types";
import { compatibleUnits, convert, formatNum, parseDecimal } from "@/lib/units";
import { createItem, updateItem } from "@/app/actions/inventory";
import type { Category, Item, Location } from "@/lib/supabase/types";
import type { ItemTypeSlug } from "@/lib/item-types";
import type { UnitCode } from "@/lib/supabase/types";

const NAME_MAX = 120;
const BRAND_MAX = 120;

type Props = {
  categories: Pick<Category, "id" | "name">[];
  units: string[];
  /** Storage locations for the picker (supplies only). */
  locations?: Pick<Location, "id" | "name">[];
  item?: Item;
  itemTypeSlug: ItemTypeSlug;
  hasCategories: boolean;
  unitLocked?: boolean;
  /** Whether the current user (Super admin) may see/edit cost. Defaults false. */
  canViewCost?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
};

function defaultUnitFor(): string {
  return "pcs";
}

/** Create / edit form for ingredients, supplies (assets) and prep items. */
export function ItemForm({
  categories,
  units: initialUnits,
  locations = [],
  item,
  itemTypeSlug,
  hasCategories,
  unitLocked = false,
  canViewCost = false,
  onSuccess,
  onCancel,
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(item?.name ?? "");
  const [brand, setBrand] = useState(item?.brand ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(item?.category_id ?? null);
  const [locationId, setLocationId] = useState<string | null>(item?.location_id ?? null);
  const [unit, setUnit] = useState<string>(item?.unit ?? defaultUnitFor());
  const [defaultCost, setDefaultCost] = useState(
    item?.default_purchase_cost != null ? String(item.default_purchase_cost) : "",
  );
  const [defaultCostUnit, setDefaultCostUnit] = useState<string>(
    item?.default_purchase_cost_unit ?? item?.unit ?? defaultUnitFor(),
  );
  const [usePurchaseUnit, setUsePurchaseUnit] = useState(Boolean(item?.purchase_unit));
  const [purchaseUnit, setPurchaseUnit] = useState<string>(item?.purchase_unit ?? "");
  const [purchaseUnitQty, setPurchaseUnitQty] = useState(
    item?.purchase_unit_qty != null ? String(item.purchase_unit_qty) : "",
  );
  // Unit the purchase-unit quantity is entered in — must be compatible with the
  // item's base unit (e.g. base g → enter "1 pack = 2 kg" or "2000 g"). Stored
  // back in the base unit on save.
  const [purchaseUnitQtyUnit, setPurchaseUnitQtyUnit] = useState<string>(item?.unit ?? defaultUnitFor());
  const [units, setUnits] = useState(initialUnits);
  const [imageUrl, setImageUrl] = useState<string | null>(item?.image_url ?? null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newItemFolder] = useState(() => item?.id ?? crypto.randomUUID());
  const [nameError, setNameError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const isEdit = !!item;
  const config = ITEM_TYPE_CONFIG[itemTypeSlug];
  // Cost is confidential — only Super admins can see or set it.
  const showDefaultCost = itemTypeSlug === "ingredients" && canViewCost;
  const showPhoto = itemTypeSlug === "supplies";
  // Storage location and brand apply to supplies (Assets).
  const showLocation = itemTypeSlug === "supplies";
  const showBrand = itemTypeSlug === "supplies";

  const lockedUnits = unitLocked
    ? units.filter((u) => compatibleUnits(item!.unit as UnitCode).includes(u as UnitCode) || u === "pcs")
    : units;
  const fullyLocked = unitLocked && lockedUnits.length <= 1;
  const visibleUnits = unitLocked ? lockedUnits : units;

  // Default cost can be denominated in a unit compatible with the item's own
  // unit (e.g. g ↔ kg, but never g ↔ l), or in its custom purchase unit
  // (e.g. "bungkus") if one is set.
  // De-duplicated: a purchase unit like "kg" is already a unit compatible with "g".
  const costUnitOptions = [
    ...new Set([...compatibleUnits(unit as UnitCode), ...(usePurchaseUnit && purchaseUnit ? [purchaseUnit] : [])]),
  ];
  const selectedDefaultCostUnit = costUnitOptions.includes(defaultCostUnit) ? defaultCostUnit : unit;

  // Units the purchase-unit quantity may be entered in (base unit + same group).
  const purchaseQtyUnitOptions = compatibleUnits(unit as UnitCode);
  const selectedPurchaseQtyUnit = purchaseQtyUnitOptions.includes(purchaseUnitQtyUnit as UnitCode)
    ? purchaseUnitQtyUnit
    : unit;

  // A standard purchase unit (kg for an item in g) converts by itself: no
  // quantity to type. Only a custom unit (bungkus, bottle) needs one.
  const knownPurchaseFactor =
    usePurchaseUnit && purchaseUnit ? convert(1, purchaseUnit as UnitCode, unit as UnitCode) : null;
  const [purchaseQtyError, setPurchaseQtyError] = useState<string | null>(null);

  function handleUsePurchaseUnitChange(checked: boolean) {
    setUsePurchaseUnit(checked);
    if (!checked) {
      setPurchaseUnit("");
      setPurchaseUnitQty("");
      if (selectedDefaultCostUnit === purchaseUnit) setDefaultCostUnit(unit);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setNameError("You must fill in name");
      return;
    }
    if (usePurchaseUnit && purchaseUnit && knownPurchaseFactor == null && !purchaseUnitQty.trim()) {
      setPurchaseQtyError(`You must fill in quantity per ${purchaseUnit}`);
      return;
    }
    setServerError(null);
    start(async () => {
      const payload = {
        name,
        brand: showBrand ? brand.trim() || null : null,
        category_id: hasCategories ? categoryId : null,
        unit,
        type: config.dbType,
        default_purchase_cost: showDefaultCost && defaultCost.trim() ? parseDecimal(defaultCost) : null,
        default_purchase_cost_unit: showDefaultCost && defaultCost.trim() ? selectedDefaultCostUnit : null,
        purchase_unit: usePurchaseUnit && purchaseUnit ? purchaseUnit : null,
        // Store the ratio in the item's base unit (convert from the entered unit).
        purchase_unit_qty:
          usePurchaseUnit && purchaseUnit && knownPurchaseFactor != null
            ? knownPurchaseFactor
            : usePurchaseUnit && purchaseUnit && purchaseUnitQty.trim()
              ? (convert(parseDecimal(purchaseUnitQty), selectedPurchaseQtyUnit as UnitCode, unit as UnitCode) ??
                parseDecimal(purchaseUnitQty))
              : null,
        image_url: showPhoto ? imageUrl : null,
        location_id: showLocation ? locationId : null,
      };
      const res = isEdit ? await updateItem(item!.id, payload) : await createItem(payload);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Saved" : "Created");
      router.refresh();
      if (onSuccess) {
        onSuccess();
      } else {
        router.push(isEdit ? `/inventory/${itemTypeSlug}/${item!.id}` : `/inventory/${itemTypeSlug}`);
      }
    });
  }

  return (
    <FormLayout onSubmit={submit}>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      {/* One untitled section: the item's info and its purchasing together. */}
      <FormSection>
        <FormControl
          label="Name"
          htmlFor="name"
          isRequired
          isInvalid={!!nameError}
          errorMessage={nameError}
          maxLength={NAME_MAX}
          valueLength={name.length}
        >
          <Input
            id="name"
            isFullWidth
            maxLength={NAME_MAX}
            isInvalid={!!nameError}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameError(null);
            }}
          />
        </FormControl>

        {showBrand && (
          <FormControl label="Brand" htmlFor="brand" maxLength={BRAND_MAX} valueLength={brand.length}>
            <Input
              id="brand"
              isFullWidth
              maxLength={BRAND_MAX}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
          </FormControl>
        )}

        {/* Category and Unit side by side, each half the form. */}
        <FormRow>
          {hasCategories && (
            <FormControl label="Category" htmlFor="category">
              <CategoryCombobox
                id="category"
                categories={categories}
                value={categoryId}
                onChange={setCategoryId}
                catType={config.dbType}
              />
            </FormControl>
          )}
          <FormControl
            label="Unit"
            htmlFor="unit"
            helpText={
              fullyLocked
                ? "Locked: no compatible units."
                : unitLocked
                  ? "Only compatible units: this item has transactions."
                  : undefined
            }
          >
            {fullyLocked ? (
              <Input id="unit" isFullWidth value={unit} readOnly disabled />
            ) : (
              <UnitCombobox
                id="unit"
                units={visibleUnits}
                onUnitsChange={setUnits}
                value={unit}
                onChange={setUnit}
                allowCreate={!unitLocked}
              />
            )}
          </FormControl>
        </FormRow>

        {showLocation && (
          <FormControl label="Station" htmlFor="location">
            <LocationCombobox id="location" locations={locations} value={locationId} onChange={setLocationId} />
          </FormControl>
        )}

        {showPhoto && (
          <ItemPhotoField
            imageUrl={imageUrl}
            onChange={setImageUrl}
            folder={newItemFolder}
            onUploadingChange={setUploadingImage}
          />
        )}

        {showDefaultCost && (
          <>
          <Checkbox
            label="Use purchase unit"
            description="For packaging bought as a different unit than it's tracked in, e.g. 1 bungkus = 5.000 g."
            checked={usePurchaseUnit}
            onChange={(e) => handleUsePurchaseUnitChange(e.target.checked)}
          />

          {usePurchaseUnit && (
            <>
              <FormRow>
                <FormControl
                  label="Purchase unit"
                  htmlFor="purchase-unit"
                  helpText={
                    knownPurchaseFactor != null
                      ? `1 ${purchaseUnit} = ${formatNum(knownPurchaseFactor)} ${unit}`
                      : undefined
                  }
                >
                  <UnitCombobox
                    id="purchase-unit"
                    units={units.filter((u) => u !== unit)}
                    onUnitsChange={setUnits}
                    value={purchaseUnit}
                    onChange={(v) => {
                      setPurchaseUnit(v);
                      setPurchaseQtyError(null);
                    }}
                  />
                </FormControl>
              </FormRow>
              {knownPurchaseFactor == null && (
              <FormRow>
                <FormControl
                  label={`Quantity per ${purchaseUnit || "purchase unit"}`}
                  htmlFor="purchase-unit-qty"
                  isRequired
                  isInvalid={!!purchaseQtyError}
                  errorMessage={purchaseQtyError}
                >
                  <Input
                    id="purchase-unit-qty"
                    inputMode="decimal"
                    autoComplete="off"
                    isFullWidth
                    isInvalid={!!purchaseQtyError}
                    value={purchaseUnitQty}
                    onChange={(e) => {
                      setPurchaseUnitQty(cleanDecimal(e.target.value));
                      setPurchaseQtyError(null);
                    }}
                    suffix={purchaseQtyUnitOptions.length > 1 ? undefined : unit || "unit"}
                  />
                </FormControl>
                {purchaseQtyUnitOptions.length > 1 && (
                  <FormControl label="Unit" htmlFor="purchase-unit-qty-unit">
                    <Select
                      id="purchase-unit-qty-unit"
                      isFullWidth
                      value={selectedPurchaseQtyUnit}
                      onChange={(e) => setPurchaseUnitQtyUnit(e.target.value)}
                      options={purchaseQtyUnitOptions.map((u) => ({ value: u, label: u }))}
                    />
                  </FormControl>
                )}
              </FormRow>
              )}
            </>
          )}

          <FormRow>
            <FormControl
              label="Default purchase cost"
              htmlFor="default-purchase-cost"
            >
              <Input
                id="default-purchase-cost"
                inputMode="decimal"
                autoComplete="off"
                prefix="Rp"
                isFullWidth
                value={defaultCost}
                onChange={(e) => setDefaultCost(cleanDecimal(e.target.value))}
                suffix={costUnitOptions.length > 1 ? undefined : `/ ${unit || "unit"}`}
              />
            </FormControl>
            {costUnitOptions.length > 1 && (
              <FormControl label="Per" htmlFor="default-purchase-cost-unit">
                <Select
                  id="default-purchase-cost-unit"
                  isFullWidth
                  value={selectedDefaultCostUnit}
                  onChange={(e) => setDefaultCostUnit(e.target.value)}
                  options={costUnitOptions.map((u) => ({ value: u, label: u }))}
                />
              </FormControl>
            )}
          </FormRow>
          </>
        )}
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => (onCancel ? onCancel() : router.back())}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending || uploadingImage}>
          {isEdit ? "Save changes" : "Save"}
        </Button>
      </FormActions>
    </FormLayout>
  );
}
