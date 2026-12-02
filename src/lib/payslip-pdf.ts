import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/** What a payslip PDF shows. Amounts are rupiah; dates are YYYY-MM-DD. */
export type PayslipPdfData = {
  company: string;
  periodLabel: string; // "Oct 2026"
  periodStart: string;
  periodEnd: string;
  payday: string;
  crew: { name: string; position: string | null; department: string | null; bank: string | null };
  presentDays: number;
  workingDays: number;
  dayOffDays: number;
  overtimeHours: number;
  earnings: { label: string; detail: string | null; amount: number }[];
  deductions: { label: string; detail: string | null; amount: number }[];
  earningsTotal: number;
  deductionsTotal: number;
  thp: number;
};

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function longDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTH[m - 1]} ${y}`;
}
function rp(n: number) {
  return `Rp ${Math.round(n).toLocaleString("id-ID")}`;
}

const INK = rgb(0.13, 0.15, 0.18);
const MUTED = rgb(0.42, 0.45, 0.5);
const LINE = rgb(0.86, 0.88, 0.9);
const FILL = rgb(0.96, 0.97, 0.98);

const PAGE = { w: 595.28, h: 841.89 }; // A4
const M = 48; // margin

/**
 * A one-page A4 payslip: company and period, the crew, attendance figures,
 * earnings and deductions tables with totals, and take home pay.
 */
export async function buildPayslipPdf(d: PayslipPdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Payslip ${d.crew.name} ${d.periodLabel}`);
  pdf.setCreator(d.company);
  const page = pdf.addPage([PAGE.w, PAGE.h]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // The standard fonts only cover WinAnsi; swap anything else.
  const clean = (s: string, font: PDFFont) =>
    [...s.replace(/−/g, "-")]
      .map((ch) => {
        try {
          font.encodeText(ch);
          return ch;
        } catch {
          return "?";
        }
      })
      .join("");
  const text = (p: PDFPage, s: string, x: number, y: number, size = 10, font = regular, color = INK) =>
    p.drawText(clean(s, font), { x, y, size, font, color });
  const right = (p: PDFPage, s: string, xRight: number, y: number, size = 10, font = regular, color = INK) => {
    const c = clean(s, font);
    p.drawText(c, { x: xRight - font.widthOfTextAtSize(c, size), y, size, font, color });
  };
  const rule = (y: number) =>
    page.drawLine({ start: { x: M, y }, end: { x: PAGE.w - M, y }, thickness: 0.75, color: LINE });

  const xR = PAGE.w - M;
  let y = PAGE.h - M;

  // Header: company + "Payslip", period on the right.
  text(page, d.company, M, y - 4, 16, bold);
  right(page, "PAYSLIP", xR, y - 4, 16, bold);
  y -= 22;
  text(page, `Period ${d.periodLabel}: ${longDate(d.periodStart)} - ${longDate(d.periodEnd)}`, M, y, 9, regular, MUTED);
  right(page, `Payday ${longDate(d.payday)}`, xR, y, 9, regular, MUTED);
  y -= 16;
  rule(y);
  y -= 22;

  // Crew details (left) and attendance figures (right).
  const fact = (label: string, value: string, x: number, yy: number) => {
    text(page, label, x, yy, 8, regular, MUTED);
    text(page, value, x, yy - 13, 10, bold);
  };
  fact("Crew", d.crew.name, M, y);
  fact("Job position", d.crew.position ?? "-", M + 190, y);
  fact("Department", d.crew.department ?? "-", M + 360, y);
  y -= 36;
  fact("Bank account", d.crew.bank ?? "-", M, y);
  fact("Present", `${d.presentDays}/${d.workingDays} days`, M + 190, y);
  fact("Day off", `${d.dayOffDays}`, M + 300, y);
  fact("Overtime", `${d.overtimeHours} h`, M + 360, y);
  y -= 40;

  // Earnings / deductions tables.
  const table = (title: string, rows: PayslipPdfData["earnings"], total: number, totalLabel: string, negative: boolean) => {
    const amt = (n: number) => (negative && n > 0 ? `-${rp(n)}` : rp(n));
    text(page, title, M, y, 12, bold);
    y -= 22;
    page.drawRectangle({ x: M, y: y - 6, width: PAGE.w - 2 * M, height: 18, color: FILL });
    text(page, "COMPONENT", M + 8, y, 8, bold, MUTED);
    text(page, "DETAIL", M + 190, y, 8, bold, MUTED);
    right(page, "AMOUNT", xR - 8, y, 8, bold, MUTED);
    y -= 22;
    if (rows.length === 0) {
      text(page, "None", M + 8, y, 10, regular, MUTED);
      y -= 18;
    }
    for (const r of rows) {
      text(page, r.label, M + 8, y);
      text(page, r.detail ?? "-", M + 190, y, 9, regular, MUTED);
      right(page, amt(r.amount), xR - 8, y);
      y -= 8;
      rule(y);
      y -= 14;
    }
    text(page, totalLabel, M + 8, y, 10, bold);
    right(page, amt(total), xR - 8, y, 10, bold);
    y -= 32;
  };
  table("Earnings", d.earnings, d.earningsTotal, "Total earnings", false);
  table("Deductions", d.deductions, d.deductionsTotal, "Total deductions", true);

  // Take home pay.
  page.drawRectangle({ x: M, y: y - 14, width: PAGE.w - 2 * M, height: 34, color: FILL, borderColor: LINE, borderWidth: 0.75 });
  text(page, "Take home pay", M + 12, y - 2, 12, bold);
  right(page, rp(d.thp), xR - 12, y - 2, 14, bold);

  // Footer.
  text(page, "This payslip is generated by the system and needs no signature.", M, M - 12, 8, regular, MUTED);

  return pdf.save();
}
