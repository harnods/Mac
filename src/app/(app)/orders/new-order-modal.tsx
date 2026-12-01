"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  Text,
  toast,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { buildTableQrDocket } from "@/lib/escpos";
import { getPairedPrinters, printToPaired } from "@/lib/printer";
import { tableOrderUrl } from "@/lib/order-url";
import type { PosTable } from "./pos-bills-board";

/**
 * The POS title bar's "New order": pick a table, then print its QR for the
 * customer to order themselves, or enter the order manually.
 */
export function NewOrderModal({
  tables,
  occupiedTableIds,
}: {
  tables: PosTable[];
  occupiedTableIds: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<PosTable | null>(null);
  const [printing, setPrinting] = useState(false);
  const [tableError, setTableError] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setSelected(null);
    setTableError(null);
    setPrintError(null);
  }

  function requireTable(): PosTable | null {
    if (!selected) setTableError("Pilih meja dulu.");
    return selected;
  }

  async function printQr() {
    const table = requireTable();
    if (!table || printing) return;
    const url = tableOrderUrl(table.code);
    setPrintError(null);

    // No paired thermal printer → fall back to a browser-printable tent card.
    if (getPairedPrinters().length === 0) {
      toast.info("Belum ada printer yang di-pair — membuka print manual");
      window.open(`/orders/qr/${table.code}`, "_blank", "noopener");
      close();
      return;
    }

    setPrinting(true);
    try {
      await printToPaired(buildTableQrDocket(table.name, url));
      toast.success(`QR ${table.name} tercetak`);
      close();
    } catch (err) {
      const msg = (err as Error).message;
      if (!/cancelled|User cancelled/i.test(msg)) setPrintError(`Gagal print: ${msg}`);
    } finally {
      setPrinting(false);
    }
  }

  function manualOrder() {
    const table = requireTable();
    if (!table) return;
    router.push(`/orders/new?table=${table.code}`);
    close();
  }

  return (
    <>
      <Button leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New order
      </Button>

      <Modal isOpen={open} onClose={close} size="md">
        <ModalContent>
          <ModalHeader>
            New order
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {printError && <Banner variant="danger">{printError}</Banner>}
              <Text size="body">Pilih meja, lalu print QR untuk customer pesan sendiri, atau input manual.</Text>
              {tables.length === 0 ? (
                <Banner variant="info">Belum ada meja. Tambahkan di Settings → Tables &amp; QR.</Banner>
              ) : (
                <FormControl label="Meja" htmlFor="new-order-table" isRequired isInvalid={!!tableError} errorMessage={tableError}>
                  <Select
                    id="new-order-table"
                    isFullWidth
                    isInvalid={!!tableError}
                    placeholder="Pilih meja"
                    value={selected?.id ?? ""}
                    onChange={(e) => {
                      setSelected(tables.find((t) => t.id === e.target.value) ?? null);
                      setTableError(null);
                    }}
                    options={tables.map((t) => ({
                      value: t.id,
                      label: `${t.name}${occupiedTableIds.includes(t.id) ? " · Terisi" : ""}`,
                    }))}
                  />
                </FormControl>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button variant="secondary" onClick={manualOrder}>
                Manual order
              </Button>
              <Button onClick={printQr} isLoading={printing}>
                Print QR
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
