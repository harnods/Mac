"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  DetailSection,
  FormActions,
  FormControl,
  FormLayout,
  InfoList,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  Text,
  Textarea,
  Toggle,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { CategoryCombobox } from "./category-combobox";
import { UnitCombobox } from "./unit-combobox";
import { ItemPhotoField } from "./item-photo-field";
import { parseDecimal } from "@/lib/units";
import { formatRp } from "@/lib/format";
import { setItemSellable, setPrepItemSale, updatePrepItemMenu } from "@/app/actions/inventory";

const STATION_OPTIONS = [
  { value: "bar", label: "Bar" },
  { value: "kitchen", label: "Kitchen" },
];
const DESCRIPTION_MAX = 500;

type PrepItem = {
  id: string;
  is_sellable: boolean;
  sell_price: number | null;
  station: string | null;
  description: string | null;
  category_id: string | null;
  image_url: string | null;
  unit: string;
};

type MenuErrors = { price?: string; station?: string };

function validate(price: string, station: string): MenuErrors {
  const errors: MenuErrors = {};
  if (!price.trim()) errors.price = "You must fill in selling price";
  if (!station) errors.station = "You must select station";
  return errors;
}

/**
 * The prep item's "Sales" region on its detail page: the à-la-carte toggle
 * (turning it on asks for a price and station first), then the menu details,
 * read-only until "Edit".
 */
export function PrepItemSaleSection({
  item,
  categories,
  units,
}: {
  item: PrepItem;
  categories: { id: string; name: string }[];
  units: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [toggleError, setToggleError] = useState<string | null>(null);

  // Toggle-on modal (price + station)
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPrice, setModalPrice] = useState(item.sell_price != null ? String(item.sell_price) : "");
  const [modalStation, setModalStation] = useState(item.station ?? "");
  const [modalErrors, setModalErrors] = useState<MenuErrors>({});
  const [modalServerError, setModalServerError] = useState<string | null>(null);

  // Menu details form (shown when sellable)
  const [description, setDescription] = useState(item.description ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(item.category_id);
  const [unit, setUnit] = useState(item.unit);
  const [sellPrice, setSellPrice] = useState(item.sell_price != null ? String(item.sell_price) : "");
  const [station, setStation] = useState(item.station ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(item.image_url);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<MenuErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function resetForm() {
    setDescription(item.description ?? "");
    setCategoryId(item.category_id);
    setUnit(item.unit);
    setSellPrice(item.sell_price != null ? String(item.sell_price) : "");
    setStation(item.station ?? "");
    setImageUrl(item.image_url);
    setErrors({});
    setServerError(null);
  }

  const categoryName = categories.find((c) => c.id === categoryId)?.name ?? null;
  const stationLabel = station === "bar" ? "Bar" : station === "kitchen" ? "Kitchen" : null;

  function handleToggle(checked: boolean) {
    setToggleError(null);
    if (checked) {
      setModalErrors({});
      setModalServerError(null);
      setModalOpen(true);
      return;
    }
    start(async () => {
      const res = await setItemSellable(item.id, false);
      if (!res.ok) {
        setToggleError(res.error);
        return;
      }
      toast.success("Removed from sale");
      router.refresh();
    });
  }

  function confirmSale(e: FormEvent) {
    e.preventDefault();
    const next = validate(modalPrice, modalStation);
    setModalErrors(next);
    if (next.price || next.station) return;
    start(async () => {
      const res = await setPrepItemSale(item.id, { sell_price: parseDecimal(modalPrice), station: modalStation });
      if (!res.ok) {
        setModalServerError(res.error);
        return;
      }
      setSellPrice(modalPrice);
      setStation(modalStation);
      setModalOpen(false);
      toast.success("Now available for sale");
      router.refresh();
    });
  }

  function saveMenu(e: FormEvent) {
    e.preventDefault();
    const next = validate(sellPrice, station);
    setErrors(next);
    if (next.price || next.station) return;
    setServerError(null);
    start(async () => {
      const res = await updatePrepItemMenu(item.id, {
        description: description.trim() || null,
        category_id: categoryId,
        image_url: imageUrl,
        unit,
        sell_price: parseDecimal(sellPrice),
        station,
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Saved");
      setEditing(false);
      router.refresh();
    });
  }

  return (
    <DetailSection title="Sales">
      {toggleError && <Banner variant="danger">{toggleError}</Banner>}
      <Toggle
        id="sellable-toggle"
        label="Available for sale (à la carte)"
        checked={item.is_sellable}
        disabled={pending}
        onChange={(e) => handleToggle(e.target.checked)}
      />

      {item.is_sellable && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "var(--mp-spacing-3)",
            }}
          >
            <Text as="h3" size="h3" weight="semiBold">
              Menu details
            </Text>
            {!editing && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
          </div>

          {!editing ? (
            <InfoList
              rows={[
                { label: "Selling price", value: item.sell_price != null ? formatRp(item.sell_price) : null },
                { label: "Station", value: stationLabel },
                { label: "Category", value: categoryName },
                { label: "Unit", value: unit },
                { label: "Description", value: description },
                {
                  label: "Photo",
                  value: imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt=""
                      style={{
                        display: "block",
                        width: "var(--mp-spacing-32)",
                        height: "var(--mp-spacing-32)",
                        objectFit: "cover",
                        borderRadius: "var(--pxl-radius-md)",
                      }}
                    />
                  ) : null,
                },
              ]}
            />
          ) : (
            <FormLayout onSubmit={saveMenu}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                <FormControl
                  label="Selling price"
                  htmlFor="menu-price"
                  isRequired
                  isInvalid={!!errors.price}
                  errorMessage={errors.price}
                >
                  <Input
                    id="menu-price"
                    inputMode="decimal"
                    autoComplete="off"
                    prefix="Rp"
                    isFullWidth
                    isInvalid={!!errors.price}
                    value={sellPrice}
                    onChange={(e) => {
                      setSellPrice(cleanDecimal(e.target.value));
                      setErrors((x) => ({ ...x, price: undefined }));
                    }}
                  />
                </FormControl>
                <FormControl
                  label="Station"
                  htmlFor="menu-station"
                  isRequired
                  isInvalid={!!errors.station}
                  errorMessage={errors.station}
                >
                  <Select
                    id="menu-station"
                    placeholder="Station"
                    isInvalid={!!errors.station}
                    value={station}
                    onChange={(e) => {
                      setStation(e.target.value);
                      setErrors((x) => ({ ...x, station: undefined }));
                    }}
                    options={STATION_OPTIONS}
                  />
                </FormControl>
                <FormControl label="Category" htmlFor="menu-category">
                  <CategoryCombobox
                    id="menu-category"
                    categories={categories}
                    value={categoryId}
                    onChange={setCategoryId}
                    catType="product"
                  />
                </FormControl>
                <FormControl label="Unit" htmlFor="menu-unit">
                  <UnitCombobox id="menu-unit" units={units} value={unit} onChange={setUnit} />
                </FormControl>
                <FormControl
                  label="Description"
                  htmlFor="menu-description"
                  helpText="Shown on the customer menu."
                  maxLength={DESCRIPTION_MAX}
                  valueLength={description.length}
                >
                  <Textarea
                    id="menu-description"
                    isFullWidth
                    rows={3}
                    maxLength={DESCRIPTION_MAX}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </FormControl>
                <ItemPhotoField
                  imageUrl={imageUrl}
                  onChange={setImageUrl}
                  folder={item.id}
                  accept="image/*"
                  helpText="Shown on the customer menu. Up to 5MB."
                  onUploadingChange={setUploading}
                />
              </div>
              <FormActions>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    resetForm();
                    setEditing(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" isLoading={pending || uploading}>
                  Save changes
                </Button>
              </FormActions>
            </FormLayout>
          )}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} size="sm">
        <ModalContent>
          <ModalHeader>
            Sell this prep item
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={confirmSale} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {modalServerError && <Banner variant="danger">{modalServerError}</Banner>}
                <FormControl
                  label="Selling price"
                  htmlFor="sale-price"
                  isRequired
                  isInvalid={!!modalErrors.price}
                  errorMessage={modalErrors.price}
                  helpText={modalPrice.trim() ? formatRp(parseDecimal(modalPrice)) : undefined}
                >
                  <Input
                    id="sale-price"
                    inputMode="decimal"
                    autoComplete="off"
                    prefix="Rp"
                    autoFocus
                    isFullWidth
                    isInvalid={!!modalErrors.price}
                    value={modalPrice}
                    onChange={(e) => {
                      setModalPrice(cleanDecimal(e.target.value));
                      setModalErrors((x) => ({ ...x, price: undefined }));
                    }}
                  />
                </FormControl>
                <FormControl
                  label="Station"
                  htmlFor="sale-station"
                  isRequired
                  isInvalid={!!modalErrors.station}
                  errorMessage={modalErrors.station}
                  helpText="Routes the order docket to the right printer."
                >
                  <Select
                    id="sale-station"
                    isFullWidth
                    placeholder="Station"
                    isInvalid={!!modalErrors.station}
                    value={modalStation}
                    onChange={(e) => {
                      setModalStation(e.target.value);
                      setModalErrors((x) => ({ ...x, station: undefined }));
                    }}
                    options={STATION_OPTIONS}
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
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
    </DetailSection>
  );
}
