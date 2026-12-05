"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import {
  Badge,
  Banner,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  badgeColor,
  toast,
  useTableSort,
} from "@/pixel";
import {
  DEVICE_INFO_SERVICE,
  OPTIONAL_SERVICES,
  getDeviceForWrite,
  findWriteCharacteristic,
  writeBytes,
} from "@/lib/printer-bt";
import { buildTestDocket } from "@/lib/escpos";
import { registerLivePrinter } from "@/lib/printer";
import { formatDateTime } from "@/lib/format";

// GATT Device Information characteristics we probe for a MAC.
const SYSTEM_ID = 0x2a23; // 8-byte EUI-64, often derived from the 48-bit MAC
const SERIAL_NUMBER = 0x2a25; // some printers put their MAC here as a string

const STORAGE_KEY = "machitori.printers";

type PairedPrinter = {
  deviceId: string;
  name: string | null;
  mac: string | null; // best-effort MAC; null when unavailable
  addedAt: string;
};

function loadPrinters(): PairedPrinter[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PairedPrinter[]) : [];
  } catch {
    return [];
  }
}

function savePrinters(list: PairedPrinter[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

const hex = (n: number) => n.toString(16).padStart(2, "0");

/** Best-effort MAC read from the Device Information Service. Returns null if the
 * printer doesn't expose it — the caller then falls back to the Bluetooth ID. */
async function readMac(server: any): Promise<string | null> {
  try {
    const dis = await server.getPrimaryService(DEVICE_INFO_SERVICE);

    // System ID (0x2A23): 8 bytes. When derived from a 48-bit MAC the middle
    // two bytes are 0xFF 0xFE (EUI-48 -> EUI-64); strip them to rebuild the MAC.
    try {
      const c = await dis.getCharacteristic(SYSTEM_ID);
      const v = await c.readValue();
      if (v.byteLength === 8) {
        const b = new Uint8Array(v.buffer);
        if (b[3] === 0xff && b[4] === 0xfe) {
          return [b[7], b[6], b[5], b[2], b[1], b[0]].map(hex).join(":").toUpperCase();
        }
      }
    } catch {
      /* characteristic not present */
    }

    // Serial number string (0x2A25) — accept it if it looks like a MAC.
    try {
      const c = await dis.getCharacteristic(SERIAL_NUMBER);
      const v = await c.readValue();
      const s = new TextDecoder().decode(v).trim();
      if (/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(s)) return s.toUpperCase();
    } catch {
      /* characteristic not present */
    }
  } catch {
    /* device information service not present */
  }
  return null;
}

export function PrinterPairing() {
  const [printers, setPrinters] = useState<PairedPrinter[]>([]);
  const [pairing, setPairing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [connectedIds, setConnectedIds] = useState<Set<string>>(new Set());
  // Web Bluetooth support and paired printers are both client-only. Compute them
  // after mount so SSR and the first client render agree (avoids hydration errors).
  const [mounted, setMounted] = useState(false);
  const supported = typeof navigator !== "undefined" && "bluetooth" in navigator;

  // Live GATT connections kept open after pairing so printing needs no re-pair.
  const connectionsRef = useRef<Map<string, { device: any; char: any }>>(new Map());

  useEffect(() => {
    // Client-only state (localStorage, Web Bluetooth) read after mount so SSR and
    // the first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    setPrinters(loadPrinters());
  }, []);

  function persist(list: PairedPrinter[]) {
    setPrinters(list);
    savePrinters(list);
  }

  function markConnected(deviceId: string, on: boolean) {
    setConnectedIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(deviceId);
      else next.delete(deviceId);
      return next;
    });
  }

  /** Hold a live connection and track disconnects. */
  function attach(deviceId: string, device: any, char: any) {
    connectionsRef.current.set(deviceId, { device, char });
    markConnected(deviceId, true);
    // Share this open connection app-wide so POS "Print QR" reuses it without
    // reconnecting or prompting again.
    registerLivePrinter(deviceId, device, char);
    device.addEventListener("gattserverdisconnected", () => {
      connectionsRef.current.delete(deviceId);
      markConnected(deviceId, false);
    });
  }

  /** Return a live write characteristic for a printer, connecting if needed. */
  async function ensureConnected(deviceId: string): Promise<any> {
    const existing = connectionsRef.current.get(deviceId);
    if (existing && existing.device.gatt?.connected) return existing.char;

    const device = await getDeviceForWrite(deviceId);
    const server = await device.gatt.connect();
    const char = await findWriteCharacteristic(server);
    attach(device.id, device, char);
    return char;
  }

  async function pair() {
    setPairing(true);
    try {
      const device = await (navigator as any).bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: OPTIONAL_SERVICES,
      });

      const server = await device.gatt.connect();
      const mac = await readMac(server);
      const char = await findWriteCharacteristic(server);
      attach(device.id, device, char); // keep the connection open

      const entry: PairedPrinter = {
        deviceId: device.id,
        name: device.name ?? null,
        mac,
        addedAt: new Date().toISOString(),
      };
      persist([...printers.filter((p) => p.deviceId !== entry.deviceId), entry]);
      toast.success(`Printer paired${entry.name ? ` — ${entry.name}` : ""}`);
    } catch (err) {
      const msg = (err as Error).message;
      if (!/cancelled|User cancelled/i.test(msg)) toast.error(`Pairing failed: ${msg}`); // pixel-police-allow-toast-error
    } finally {
      setPairing(false);
    }
  }

  async function connect(p: PairedPrinter) {
    setBusyId(p.deviceId);
    try {
      await ensureConnected(p.deviceId);
      toast.success("Printer connected");
    } catch (err) {
      const msg = (err as Error).message;
      if (!/cancelled|User cancelled/i.test(msg)) toast.error(`Connection failed: ${msg}`); // pixel-police-allow-toast-error
    } finally {
      setBusyId(null);
    }
  }

  async function testPrint(p: PairedPrinter) {
    setBusyId(p.deviceId);
    try {
      const char = await ensureConnected(p.deviceId);
      const label = p.name ?? (p.mac ? `MAC ${p.mac}` : `Device ${p.deviceId.slice(0, 8)}`);
      await writeBytes(char, buildTestDocket(formatDateTime(new Date().toISOString()), label));
      toast.success("Test print sent");
    } catch (err) {
      const msg = (err as Error).message;
      if (!/cancelled|User cancelled/i.test(msg)) toast.error(`Test print failed: ${msg}`); // pixel-police-allow-toast-error
    } finally {
      setBusyId(null);
    }
  }

  function forget(deviceId: string) {
    const conn = connectionsRef.current.get(deviceId);
    try {
      conn?.device.gatt?.disconnect();
    } catch {
      /* ignore */
    }
    connectionsRef.current.delete(deviceId);
    markConnected(deviceId, false);
    persist(printers.filter((p) => p.deviceId !== deviceId));
  }

  const { rows: sortedPrinters, sortHead } = useTableSort(printers, {
    printer: { type: "text", value: (p) => p.name ?? "Unknown printer" },
    status: { type: "text", value: (p) => (connectedIds.has(p.deviceId) ? "Connected" : "Not connected") },
  });

  // Until mounted, render a stable placeholder matching the server output so
  // hydration sees identical markup regardless of the client's capabilities.
  if (!mounted) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }} aria-busy="true">
        <Skeleton width="60%" height={20} />
        <Skeleton width="40%" height={20} />
      </div>
    );
  }

  if (!supported) {
    return (
      <Banner variant="warning">
        This browser doesn&apos;t support Web Bluetooth. Use Chrome on Android over HTTPS to pair a printer.
      </Banner>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--mp-spacing-4)" }}>
      {printers.length === 0 ? (
        <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
          No printers paired yet.
        </Text>
      ) : (
        <div style={{ alignSelf: "stretch" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("printer", "Printer")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedPrinters.map((p) => {
                const connected = connectedIds.has(p.deviceId);
                const busy = busyId === p.deviceId;
                return (
                  <TableRow key={p.deviceId}>
                    <TableCell>
                      <Text as="span">{p.name ?? "Unknown printer"}</Text>
                      <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                        {p.mac ? `MAC ${p.mac}` : `Device ID ${p.deviceId}`}
                      </Text>
                    </TableCell>
                    <TableCell>
                      <Badge color={badgeColor(connected ? "connected" : "disconnected")}>
                        {connected ? "Connected" : "Not connected"}
                      </Badge>
                    </TableCell>
                    <TableCell align="right">
                      <span style={{ display: "inline-flex", justifyContent: "flex-end", flexWrap: "wrap", gap: "var(--mp-spacing-2)" }}>
                        {!connected && (
                          <Button variant="secondary" onClick={() => connect(p)} isLoading={busy}>
                            Connect
                          </Button>
                        )}
                        <Button variant="secondary" onClick={() => testPrint(p)} isLoading={busy}>
                          Test print
                        </Button>
                        <Button variant="ghost" onClick={() => forget(p.deviceId)}>
                          Forget
                        </Button>
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Button onClick={pair} isLoading={pairing}>
        Pair printer
      </Button>
    </div>
  );
}
