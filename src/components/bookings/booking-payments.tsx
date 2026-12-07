"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DatePicker,
  DetailSection,
  FormControl,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  TableCell,
  TableRow,
  Text,
  Tooltip,
  Upload,
  toast,
} from "@/pixel";
import { CircleMinus } from "@/pixel/icons";
import { PagedTable } from "@/components/shared/paged-table";
import { formatRp, formatWeekdayFullDate } from "@/lib/format";
import { DP_STATE, PAYMENT_METHODS, type DpMode, type DpState } from "@/lib/bookings";
import { deleteBookingPayment, getPaymentProofUrl, recordBookingPayment, setBookingStatus, setDpRefunded } from "@/app/actions/bookings";

export type BookingPayment = { id: string; paid_on: string; amount: number; method: string; note: string | null; has_proof: boolean };

const muted = { color: "var(--mp-colors-text-secondary)" };
const methodLabel = (m: string) => PAYMENT_METHODS.find((x) => x.value === m)?.label ?? m;

/**
 * A booking's down payment: what's asked (and by when), where it stands, the
 * payments the back office recorded (with their transfer proof), and Record
 * payment. Once it's paid in full, a pending booking offers Confirm (never
 * automatic). A cancelled booking keeps its DP unless marked refunded.
 */
export function BookingPayments({
  bookingId,
  canEdit,
  mode,
  value,
  dueDate,
  due,
  paid,
  state,
  status,
  refunded,
  today,
  payments,
  openRecord = false,
  show = true,
}: {
  bookingId: string;
  canEdit: boolean;
  mode: DpMode;
  value: number | null;
  dueDate: string | null;
  due: number;
  paid: number;
  state: DpState;
  status: string;
  refunded: boolean;
  today: string;
  payments: BookingPayment[];
  /** Open Record down payment straight away (the Actions menu's item, ?record=down-payment). */
  openRecord?: boolean;
  /** Whether the section shows (a DP is asked or was paid); otherwise only the dialog can open, from the Actions menu. */
  show?: boolean;
}) {
  const router = useRouter();
  const [recording, setRecording] = useState(openRecord);
  // Drop ?record= once the dialog is open, so a refresh doesn't open it again.
  // (The menu item is a link to this same page, so the section may already be on screen.)
  useEffect(() => {
    if (!openRecord) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecording(true);
    router.replace(`/bookings/${bookingId}`, { scroll: false });
  }, [openRecord, bookingId, router]);
  const [pending, start] = useTransition();
  const remaining = Math.max(due - paid, 0);
  const asked = mode === "percent" ? `${value}% of the estimate, ${formatRp(due)}` : formatRp(due);

  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.error);
      else {
        toast.success(done);
        router.refresh();
      }
    });

  async function openProof(id: string) {
    // Open the tab on the click itself (Safari blocks one opened after a wait), then point it at the signed link.
    const tab = window.open("", "_blank");
    const r = await getPaymentProofUrl(id);
    if (r.ok && tab) {
      tab.opener = null;
      tab.location.href = r.url;
    } else {
      tab?.close();
      toast.error(r.ok ? "Allow pop-ups to view the proof" : r.error);
    }
  }

  const dialog = recording && (
    <RecordPaymentModal
      bookingId={bookingId}
      today={today}
      suggested={remaining}
      onClose={() => setRecording(false)}
      onSaved={() => {
        setRecording(false);
        toast.success("Down payment recorded");
        router.refresh();
      }}
    />
  );
  if (!show) return dialog || null;

  return (
    <DetailSection
      title="Down payment"
      actions={
        canEdit && status !== "cancelled" ? (
          <Button variant="secondary" onClick={() => setRecording(true)}>
            Record down payment
          </Button>
        ) : undefined
      }
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", flexWrap: "wrap" }}>
        {state !== "none" && <Badge color={DP_STATE[state].color}>{DP_STATE[state].label}</Badge>}
        <Text>
          {asked}
          {dueDate ? `, by ${formatWeekdayFullDate(dueDate)}` : ""}. Paid {formatRp(paid)}
          {remaining > 0 ? `, ${formatRp(remaining)} to go.` : "."}
        </Text>
      </div>

      {state === "paid" && status === "pending" && canEdit && (
        <Banner variant="success" title="Down payment received">
          <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", flexWrap: "wrap" }}>
            <span>Confirm this booking now that the down payment is in.</span>
            <Button isLoading={pending} onClick={() => run(() => setBookingStatus(bookingId, "confirmed"), "Booking confirmed")}>
              Confirm booking
            </Button>
          </div>
        </Banner>
      )}

      {status === "cancelled" && paid > 0 && (
        <Banner variant="info">
          <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)", flexWrap: "wrap" }}>
            <span>
              {refunded
                ? `The booking was cancelled and the down payment of ${formatRp(paid)} was refunded.`
                : `The booking was cancelled. The down payment of ${formatRp(paid)} is kept.`}
            </span>
            {canEdit && (
              <Button variant="secondary" isLoading={pending} onClick={() => run(() => setDpRefunded(bookingId, !refunded), refunded ? "Marked as kept" : "Marked as refunded")}>
                {refunded ? "Mark as kept" : "Mark as refunded"}
              </Button>
            )}
          </div>
        </Banner>
      )}

      {payments.length === 0 ? (
        <Text style={muted}>No payment recorded yet.</Text>
      ) : (
        <PagedTable
          progressive={{ noun: "payments" }}
          columns={[
            { label: "Date", sort: "text" },
            { label: "Method", sort: "text" },
            { label: "Note", sort: "text" },
            { label: "Proof" },
            { label: "Amount", align: "right", sort: "number" },
            ...(canEdit ? [{ label: "", "aria-label": "Remove" }] : []),
          ]}
          rows={payments.map((p) => ({
            key: p.id,
            sort: [p.paid_on, methodLabel(p.method), p.note ?? "", null, p.amount, ...(canEdit ? [null] : [])],
            node: (
              <TableRow key={p.id}>
                <TableCell className="pxl-datatable__td--nowrap">{formatWeekdayFullDate(p.paid_on)}</TableCell>
                <TableCell>{methodLabel(p.method)}</TableCell>
                <TableCell>{p.note ?? "—"}</TableCell>
                <TableCell>
                  {p.has_proof ? (
                    <Button variant="textLink" onClick={() => openProof(p.id)}>
                      View
                    </Button>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  {formatRp(p.amount)}
                </TableCell>
                {canEdit && (
                  <TableCell align="right">
                    <Tooltip content="Remove payment">
                      <Button
                        type="button"
                        variant="ghost"
                        iconOnly
                        aria-label={`Remove the payment of ${formatRp(p.amount)}`}
                        onClick={() => run(() => deleteBookingPayment(bookingId, p.id), "Payment removed")}
                      >
                        <Icon size="sm">
                          <CircleMinus />
                        </Icon>
                      </Button>
                    </Tooltip>
                  </TableCell>
                )}
              </TableRow>
            ),
          }))}
        />
      )}

      {dialog}
    </DetailSection>
  );
}

/** A phone photo shrunk to 1600px on its longer side as a JPEG, so it goes up quickly (PDFs and photos the browser can't read go as they are). */
async function shrinkPhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

function RecordPaymentModal({ bookingId, today, suggested, onClose, onSaved }: { bookingId: string; today: string; suggested: number; onClose: () => void; onSaved: () => void }) {
  const [paidOn, setPaidOn] = useState(today);
  const [amount, setAmount] = useState(suggested ? String(suggested) : "");
  const [method, setMethod] = useState("transfer");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  function save() {
    setServerError(null);
    const form = new FormData();
    form.set("paid_on", paidOn);
    form.set("amount", amount);
    form.set("method", method);
    form.set("note", note);
    start(async () => {
      if (proof) form.set("proof", await shrinkPhoto(proof));
      const r = await recordBookingPayment(bookingId, form);
      if (!r.ok) {
        setServerError(r.error);
        setErrors(r.fieldErrors ?? {});
      } else onSaved();
    });
  }

  return (
    <Modal isOpen onClose={onClose} size="md">
      <ModalContent>
        <ModalHeader>
          Record down payment
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <FormControl label="Date" htmlFor="payment-date" isRequired isInvalid={!!errors.paid_on} errorMessage={errors.paid_on}>
              <DatePicker id="payment-date" value={paidOn} max={today} onChange={setPaidOn} />
            </FormControl>
            <FormControl label="Amount" htmlFor="payment-amount" isRequired isInvalid={!!errors.amount} errorMessage={errors.amount}>
              <Input id="payment-amount" prefix="Rp" inputMode="numeric" isFullWidth isInvalid={!!errors.amount} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} />
            </FormControl>
            <FormControl label="Method" htmlFor="payment-method" isRequired>
              <Select id="payment-method" value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))} />
            </FormControl>
            <FormControl label="Note" htmlFor="payment-note" helpText="The sender's name or bank, for example.">
              <Input id="payment-note" isFullWidth value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
            </FormControl>
            <FormControl label="Proof" isInvalid={!!errors.proof} errorMessage={errors.proof} helpText="A photo or PDF of the transfer. Photos are made smaller before they go up; a PDF can be 3.5 MB.">
              <Upload
                accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                fileName={proof?.name}
                isInvalid={!!errors.proof}
                onFilesSelected={(files) => setProof(files[0] ?? null)}
                onClear={() => setProof(null)}
              />
            </FormControl>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save} isLoading={saving}>
              Record
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
