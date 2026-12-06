import { describe, expect, it } from "vitest";
import {
  findHeader,
  formatFits,
  groupReceipts,
  guessColumns,
  guessDateFormat,
  guessOnce,
  guessStatuses,
  parseAmount,
  parseCsv,
  parseDate,
  resolveReceipts,
  splitModifiers,
  suggestModifier,
  suggestPayment,
  suggestProduct,
  summarizeDays,
  NEW_PRODUCT,
  type PosCatalog,
  type PosFormat,
} from "@/lib/pos-import";

// A POS export like the one Machimoto's POS gives: report lines on top, the
// receipt named on its first row only, totals on the first row, a TOTAL row.
const CSV = `Sales Feed
Period,2026-12-05 00:00:00 - 2026-12-05 23:59:59

Receipt No,Sales Date,Sales Time,Product Name,Product qty,Modifiers,Price,Gross Sales,Total Discount,Service Charge,Total Tax,Payment Method,Status
AB-1,05/12/2026,10:00:00,Americano,2,1x ICED,35000,70000,0,5250,10500,EDC Mandiri,Paid
,,,French Fries,1,,45000,45000,0,,,,
AB-2,05/12/2026,11:00:00,Tori Katsu,2,"2x Japonica Rice",40000,112000,0,0,0,No Payment,Paid
AB-3,05/12/2026,12:00:00,Coffee Latte,1,,40000,40000,0,2000,4200,QRIS,Paid
AB-3,05/12/2026,12:30:00,Coffee Latte,1,,40000,40000,0,2000,4200,QRIS,Refunded
AB-4,06/12/2026,09:00:00,Mystery Cake,1,,30000,30000,3000,1350,2835,"Runchise Online Ordering - QRIS",Paid
TOTAL,,,,,,,337000,3000,10600,21735,,`;

const catalog: PosCatalog = {
  products: [
    { id: "americano", name: "Americano", sellPrice: 35000, variantPriceEach: false, isAddon: false, status: "active" },
    { id: "fries", name: "French Fries", sellPrice: 45000, variantPriceEach: false, isAddon: false, status: "active" },
    { id: "katsu", name: "Tori Katsu", sellPrice: 40000, variantPriceEach: false, isAddon: false, status: "active" },
    { id: "latte", name: "Coffee Latte", sellPrice: 40000, variantPriceEach: false, isAddon: false, status: "active" },
    { id: "rice-addon", name: "Japonica Rice (Add-on)", sellPrice: 16000, variantPriceEach: false, isAddon: true, status: "active" },
  ],
  variants: [
    { id: "am-hot", productId: "americano", price: 35000, isActive: true, values: ["Hot"] },
    { id: "am-iced", productId: "americano", price: 35000, isActive: true, values: ["Iced"] },
  ],
  addonLinks: [],
  paymentMethods: ["Cash", "EDC Bank Mandiri", "QRIS"],
};

const data = findHeader(parseCsv(CSV))!;
const columns = guessColumns(data.headers);
const format: PosFormat = {
  name: "Test POS",
  columns,
  options: { dateFormat: "dmy", statuses: ["Paid"], once: [] },
  products: {
    Americano: { productId: "americano", variantId: "am-hot" },
    "French Fries": { productId: "fries", variantId: null },
    "Tori Katsu": { productId: "katsu", variantId: null },
    "Coffee Latte": { productId: "latte", variantId: null },
    "Mystery Cake": { productId: NEW_PRODUCT, variantId: null },
  },
  modifiers: { ICED: { kind: "variant", value: "Iced" }, "Japonica Rice": { kind: "addon", productId: "rice-addon" } },
  payments: { "EDC Mandiri": "EDC Bank Mandiri", "No Payment": null, QRIS: "QRIS", "Runchise Online Ordering - QRIS": "QRIS" },
};

describe("reading a POS file", () => {
  it("reads amounts in the ways POSes write them", () => {
    expect(parseAmount("30000")).toBe(30000);
    expect(parseAmount("30.000")).toBe(30000);
    expect(parseAmount("1.250.000")).toBe(1250000);
    expect(parseAmount("30,000.50")).toBe(30000.5);
    expect(parseAmount("30.000,50")).toBe(30000.5);
    expect(parseAmount("Rp 45.000")).toBe(45000);
    expect(parseAmount("12.5")).toBe(12.5);
    expect(parseAmount("-55000")).toBe(-55000);
    expect(parseAmount("(1.000)")).toBe(-1000);
    expect(parseAmount("-")).toBe(0);
    expect(parseAmount("")).toBe(0);
  });

  it("reads dates in the format chosen, ISO whatever the format", () => {
    expect(parseDate("05/12/2026", "dmy")).toBe("2026-12-05");
    expect(parseDate("12/05/2026", "mdy")).toBe("2026-12-05");
    expect(parseDate("2026-12-05 10:00", "dmy")).toBe("2026-12-05");
    expect(parseDate("5-Des-2026", "dmy")).toBe("2026-12-05");
    expect(parseDate("31/02/2026", "dmy")).toBeNull();
    expect(guessDateFormat(["05/12/2026", "25/12/2026"])).toBe("dmy");
    expect(guessDateFormat(["12/25/2026"])).toBe("mdy");
    expect(guessDateFormat(["2026-12-25"])).toBe("ymd");
  });

  it("finds the header under the report lines and guesses the columns", () => {
    expect(data.headers[0]).toBe("Receipt No");
    expect(columns).toMatchObject({
      receipt: "Receipt No",
      date: "Sales Date",
      time: "Sales Time",
      product: "Product Name",
      qty: "Product qty",
      modifiers: "Modifiers",
      price: "Price",
      gross: "Gross Sales",
      discount: "Total Discount",
      serviceCharge: "Service Charge",
      tax: "Total Tax",
      payment: "Payment Method",
      status: "Status",
    });
    expect(formatFits(columns, data.headers)).toBe(true);
    expect(formatFits({ ...columns, product: "Item" }, data.headers)).toBe(false);
  });

  it("reads semicolon files and quoted cells with commas and newlines", () => {
    expect(parseCsv('a;b\n"1,5";"x\ny"')).toEqual([["a", "b"], ["1,5", "x\ny"]]);
  });

  it("groups rows into receipts: continuation rows, a refund under the same number, no TOTAL row", () => {
    const recs = groupReceipts(data, columns, format.options);
    expect(recs.map((r) => r.number)).toEqual(["AB-1", "AB-2", "AB-3", "AB-3", "AB-4"]);
    expect(recs[0].lines.map((l) => l.name)).toEqual(["Americano", "French Fries"]);
    expect(recs[0].serviceCharge).toBe(5250);
    expect(recs[2].status).toBe("Paid");
    expect(recs[3].status).toBe("Refunded");
    expect(recs[0].key).toBe("AB-1|2026-12-05|10:00:00");
    expect(recs[4].lines).toHaveLength(1);
  });

  it("takes an amount once when the POS repeats it on every row", () => {
    const sheet = findHeader(parseCsv(`No,Date,Item,Qty,Price,Tax\nR1,01/01/2026,A,1,10000,3000\nR1,01/01/2026,B,1,20000,3000\nR2,01/01/2026,A,1,10000,1000\nR2,01/01/2026,C,1,5000,1000`))!;
    const cols = guessColumns(sheet.headers);
    expect(guessOnce(sheet, cols)).toEqual(["tax"]);
    const recs = groupReceipts(sheet, cols, { dateFormat: "dmy", statuses: [], once: ["tax"] });
    expect(recs).toHaveLength(2);
    expect(recs[0].tax).toBe(3000);
    expect(recs[0].lines).toHaveLength(2);
  });

  it("splits modifiers with their counts", () => {
    expect(splitModifiers("1x Fresh Milk,2x Extra Shot")).toEqual([
      { name: "Fresh Milk", count: 1 },
      { name: "Extra Shot", count: 2 },
    ]);
    expect(splitModifiers("-")).toEqual([]);
  });
});

describe("resolving receipts", () => {
  const recs = groupReceipts(data, columns, format.options);
  const { receipts, problems } = resolveReceipts(recs, format, catalog);

  it("leaves out statuses not imported", () => {
    expect(receipts.map((r) => r.number)).toEqual(["AB-1", "AB-2", "AB-3", "AB-4"]);
    expect(problems.excludedStatuses).toEqual({ Refunded: 1 });
  });

  it("picks the variant from a modifier, else the default", () => {
    expect(receipts[0].lines[0]).toEqual({ p: "americano", v: "am-iced", u: 35000, q: 2 });
    expect(receipts[0].method).toBe("EDC Bank Mandiri");
  });

  it("makes an add-on its own line, priced from what the line cost on top", () => {
    expect(receipts[1].lines).toEqual([
      { p: "katsu", v: null, u: 40000, q: 2 },
      { p: "rice-addon", v: null, u: 16000, q: 2 },
    ]);
  });

  it("books a complimentary receipt as a full discount with no payment", () => {
    expect(receipts[1].method).toBeNull();
    expect(receipts[1].discount).toBe(112000);
    expect(receipts[1].sc).toBe(0);
  });

  it("prices a product created on import as the POS line", () => {
    expect(receipts[3].lines[0]).toMatchObject({ p: `${NEW_PRODUCT}:Mystery Cake`, u: 30000 });
  });

  it("reports what still needs matching", () => {
    const { problems: p } = resolveReceipts(recs, { ...format, products: {}, payments: {} }, catalog);
    expect(p.unmatchedProducts.sort()).toEqual(["Americano", "Coffee Latte", "French Fries", "Mystery Cake", "Tori Katsu"]);
    expect(p.unmatchedPayments.length).toBe(4);
    const noDefault = resolveReceipts(recs, { ...format, products: { ...format.products, Americano: { productId: "americano", variantId: null } }, modifiers: {} }, catalog);
    expect(noDefault.problems.noVariant).toEqual(["Americano: Americano"]);
  });

  it("sums each day, leaving out receipts already imported", () => {
    const days = summarizeDays(receipts, new Set(["AB-3|2026-12-05|12:00:00"]));
    expect(days.map((d) => d.date)).toEqual(["2026-12-05", "2026-12-06"]);
    expect(days[0]).toMatchObject({ receipts: 2, skipped: 1, gross: 227000, discount: 112000, serviceCharge: 5250, tax: 10500 });
    expect(days[0].total).toBe(227000 - 112000 + 5250 + 10500);
    expect(days[0].payments).toEqual({ "EDC Bank Mandiri": 130750 });
    expect(days[1].payments).toEqual({ QRIS: 30000 - 3000 + 1350 + 2835 });
  });
});

describe("suggestions", () => {
  it("suggests products, modifiers, payments and statuses", () => {
    expect(suggestProduct("americano", catalog)).toEqual({ productId: "americano", variantId: "am-hot" });
    expect(suggestProduct("Fries French", catalog)?.productId).toBe("fries");
    expect(suggestProduct("Ramen", catalog)).toBeNull();
    expect(suggestModifier("ICED", catalog)).toEqual({ kind: "variant", value: "Iced" });
    expect(suggestModifier("Japonica Rice", catalog)).toEqual({ kind: "addon", productId: "rice-addon" });
    expect(suggestModifier("Less sugar", catalog)).toEqual({ kind: "ignore" });
    expect(suggestPayment("No Payment", catalog)).toBeNull();
    expect(suggestPayment("EDC Mandiri", catalog)).toBe("EDC Bank Mandiri");
    expect(suggestPayment("Runchise Online Ordering - QRIS", catalog)).toBe("QRIS");
    expect(suggestPayment("GoPay", catalog)).toBeUndefined();
    expect(guessStatuses(["Paid", "Void", "Refunded"])).toEqual(["Paid"]);
  });
});
