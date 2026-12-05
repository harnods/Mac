"use client";
import { DEFAULT_STATION } from "@/lib/stations";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Badge,
  Banner,
  Button,
  ButtonGroup,
  EmptyState,
  FormControl,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Toggle,
  badgeColor,
  toast,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { createClient } from "@/lib/supabase/client";
import { formatRp, formatDateTime } from "@/lib/format";
import { buildStationDocket, buildTableChecker, buildTestDocket, type TableChecker } from "@/lib/escpos";
import { getPairedPrinters, printToPaired, reconnectPrinter, keepAlivePrinter, hasLivePrinter } from "@/lib/printer";
import { markOrderPrinted } from "@/app/actions/orders";

type OrderItem = { id: string; name_snapshot: string; qty: number; note: string | null; item_id: string | null; item: { station: string | null } | null };
type OrderRow = {
  id: string;
  seq: number;
  order_number: string;
  status: string;
  table_name_snapshot: string | null;
  total: number;
  notes: string | null;
  printed_at: string | null;
  created_at: string;
  order_items: OrderItem[];
};

const ORDER_SELECT =
  "id, seq, order_number, status, table_name_snapshot, total, notes, printed_at, created_at, order_items(id, name_snapshot, qty, note, item_id, item:items!item_id(station))";

const LOCATION_KEY = "machitori.print_location";
const DOCKET_KEY = "machitori.print_auto_docket";
const CHECKER_KEY = "machitori.print_auto_checker";

/** Unassigned products default to the bar. */
const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });
const spread: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-3)",
};

function itemStation(it: OrderItem): string {
  return it.item?.station ?? DEFAULT_STATION;
}

function jakartaDayStartIso(): string {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return new Date(`${day}T00:00:00+07:00`).toISOString();
}

export function PrintStationClient({ stations }: { stations: { code: string; name: string }[] }) {
  const supabase = useRef(createClient());
  const [mounted, setMounted] = useState(false);
  const [secure] = useState(() => (typeof window === "undefined" ? true : window.isSecureContext));
  const [printerName, setPrinterName] = useState<string | null>(null);
  // The station this tablet prints for, by code ("bar", "kitchen", ...).
  const [location, setLocation] = useState(DEFAULT_STATION);
  const [autoDocket, setAutoDocket] = useState(true);
  const [autoChecker, setAutoChecker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const { rows: sortedOrders, sortHead } = useTableSort(orders, {
    order: { type: "text", value: (o) => o.order_number },
    table: { type: "text", value: (o) => o.table_name_snapshot },
    items: { type: "number", value: (o) => o.order_items.length },
    total: { type: "number", value: (o) => o.total },
    created: { type: "date", value: (o) => o.created_at },
    status: { type: "text", value: (o) => (o.printed_at ? "Tercetak" : null) },
  });
  const { pageRows: orderRows, pagination: ordersPagination } = useLocalPagedRows(sortedOrders);
  const [connected, setConnected] = useState(false);
  // Orders whose auto-print failed (printer was disconnected) — staff must know.
  const [failed, setFailed] = useState<OrderRow[]>([]);
  const { rows: sortedFailed, sortHead: failedSortHead } = useTableSort(failed, {
    order: { type: "text", value: (o) => o.order_number },
    table: { type: "text", value: (o) => o.table_name_snapshot },
  });
  const audioRef = useRef<AudioContext | null>(null);

  function alarm() {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioRef.current) audioRef.current = new AC();
      const ctx = audioRef.current;
      ctx.resume?.();
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.value = 880;
        g.gain.value = 0.08;
        const t = ctx.currentTime + i * 0.4;
        o.start(t);
        o.stop(t + 0.25);
      }
    } catch {
      /* audio not available */
    }
  }

  const locationRef = useRef(location);
  const docketRef = useRef(autoDocket);
  const checkerRef = useRef(autoChecker);
  useEffect(() => { locationRef.current = location; }, [location]);
  useEffect(() => { docketRef.current = autoDocket; }, [autoDocket]);
  useEffect(() => { checkerRef.current = autoChecker; }, [autoChecker]);

  useEffect(() => {
    // Client-only state (localStorage, Web Bluetooth) read after mount so SSR and
    // the first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    setPrinterName(getPairedPrinters()[0]?.name ?? null);
    try {
      const loc = localStorage.getItem(LOCATION_KEY);
      // Older tablets saved the name ("Bar"); codes are lowercase.
      if (loc) setLocation(loc.toLowerCase());
      const d = localStorage.getItem(DOCKET_KEY);
      if (d != null) setAutoDocket(d === "1");
      const c = localStorage.getItem(CHECKER_KEY);
      if (c != null) setAutoChecker(c === "1");
    } catch {
      /* ignore */
    }
  }, []);

  function changeLocation(v: string) {
    setLocation(v);
    try { localStorage.setItem(LOCATION_KEY, v); } catch { /* ignore */ }
  }
  function persistToggle(key: string, v: boolean) {
    try { localStorage.setItem(key, v ? "1" : "0"); } catch { /* ignore */ }
  }

  const fetchOrders = useCallback(async () => {
    const { data } = await supabase.current
      .from("orders")
      .select(ORDER_SELECT)
      .in("status", ["new", "preparing", "ready"])
      .order("created_at", { ascending: false })
      .limit(30);
    setOrders((data ?? []) as unknown as OrderRow[]);
  }, []);

  const dailyQueue = useCallback(async (seq: number): Promise<number | null> => {
    const { count } = await supabase.current
      .from("orders")
      .select("id", { count: "exact", head: true })
      .gte("created_at", jakartaDayStartIso())
      .lte("seq", seq);
    return count ?? null;
  }, []);

  /** Print whatever this station is responsible for: its station docket and/or
   *  the full table checker, per the toggles. */
  const printOrder = useCallback(
    async (order: OrderRow, opts: { docket: boolean; checker: boolean; silent?: boolean; allowPrompt?: boolean }) => {
      const allowPrompt = opts.allowPrompt ?? true;
      const loc = locationRef.current;
      const stationItems = order.order_items.filter((i) => itemStation(i) === loc);

      if (opts.docket && stationItems.length === 0 && !opts.checker) {
        if (!opts.silent) toast.info(`Tidak ada item ${locationRef.current} di ${order.order_number}`);
        return;
      }

      try {
        const queue = await dailyQueue(order.seq);
        const base: TableChecker = {
          orderNumber: order.order_number,
          tableName: order.table_name_snapshot,
          createdAt: order.created_at,
          orderType: "DINE IN",
          items: [],
          queue,
          location: locationRef.current,
        };

        if (opts.docket && stationItems.length > 0) {
          await printToPaired(
            buildStationDocket({
              ...base,
              station: stations.find((st) => st.code === locationRef.current)?.name ?? locationRef.current,
              items: stationItems.map((i) => ({ qty: i.qty, name: i.name_snapshot, note: i.note })),
            }),
            undefined,
            { allowPrompt },
          );
        }
        if (opts.checker) {
          await printToPaired(
            buildTableChecker({
              ...base,
              items: order.order_items.map((i) => ({ qty: i.qty, name: i.name_snapshot, note: i.note })),
            }),
            undefined,
            { allowPrompt },
          );
        }

        await markOrderPrinted(order.id);
        setFailed((prev) => prev.filter((o) => o.id !== order.id));
        setConnected(hasLivePrinter());
        if (!opts.silent) toast.success(`Tercetak: ${order.order_number}`);
        fetchOrders();
      } catch (err) {
        const msg = (err as Error).message;
        // Never let a failed print pass unnoticed: flag the order + sound the alarm.
        setFailed((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
        setConnected(hasLivePrinter());
        alarm();
        if (!opts.silent) toast.error(`Gagal print: ${msg}`); // pixel-police-allow-toast-error
      }
    },
    [dailyQueue, fetchOrders, stations],
  );

  // Initial load + realtime auto-print on new orders.
  useEffect(() => {
    const client = supabase.current;
    fetchOrders();
    const known = new Set<string>();
    const channel = client
      .channel("print-station")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        async (payload) => {
          fetchOrders();
          const row = payload.new as { id?: string } | null;
          if (payload.eventType === "INSERT" && row?.id && !known.has(row.id)) {
            known.add(row.id);
            if (!docketRef.current && !checkerRef.current) return;
            const { data } = await supabase.current.from("orders").select(ORDER_SELECT).eq("id", row.id).maybeSingle();
            if (data) printOrder(data as unknown as OrderRow, { docket: docketRef.current, checker: checkerRef.current, silent: true, allowPrompt: false });
          }
        },
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [fetchOrders, printOrder]);

  // Keep the printer connection warm and auto-recover from idle drops so orders
  // keep printing. Runs while auto-print is on; also refreshes the status badge.
  useEffect(() => {
    let stopped = false;
    async function tick() {
      if (stopped) return;
      const autoOn = docketRef.current || checkerRef.current;
      if (autoOn) {
        if (hasLivePrinter()) await keepAlivePrinter();
        else await reconnectPrinter();
      }
      if (!stopped) setConnected(hasLivePrinter());
    }
    tick();
    const id = setInterval(tick, 15000);
    return () => { stopped = true; clearInterval(id); };
  }, []);

  async function reconnectNow() {
    setBusy(true);
    const ok = await reconnectPrinter();
    setConnected(hasLivePrinter());
    setBusy(false);
    if (!ok) toast.error("Tidak bisa hubungkan ulang otomatis — coba Test print untuk pilih printer."); // pixel-police-allow-toast-error
    else toast.success("Printer tersambung kembali");
  }

  async function reprintFailed() {
    const list = [...failed];
    for (const o of list) {
      await printOrder(o, { docket: docketRef.current || true, checker: checkerRef.current, allowPrompt: true, silent: true });
    }
  }

  async function testPrint() {
    setBusy(true);
    try {
      await printToPaired(buildTestDocket(formatDateTime(new Date().toISOString()), `Location: ${location}`));
      toast.success("Test print terkirim — printer siap");
    } catch (err) {
      const msg = (err as Error).message;
      if (!/cancelled|User cancelled/i.test(msg)) toast.error(`Gagal: ${msg}`); // pixel-police-allow-toast-error
    } finally {
      setBusy(false);
    }
  }

  if (!secure) {
    return (
      <Banner variant="warning">
        Web Bluetooth hanya jalan di koneksi aman (HTTPS). Buka halaman ini dari URL produksi
        (HTTPS) di tablet Android — bukan dari IP lokal.
      </Banner>
    );
  }

  return (
    <div style={stack("var(--mp-spacing-6)")}>
      <div style={stack("var(--mp-spacing-5)")}>
        {mounted && !printerName ? (
          <Banner variant="warning">Belum ada printer yang di-pair. Pair dulu di bagian Printers di atas.</Banner>
        ) : (
          <div style={{ ...spread, flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
              <Text as="span" size="body">
                Printer: {printerName ?? "…"}
              </Text>
              <Badge color={badgeColor(connected ? "connected" : "disconnected")}>
                {connected ? "Tersambung" : "Terputus"}
              </Badge>
            </span>
            <ButtonGroup>
              {!connected && (
                <Button variant="secondary" onClick={reconnectNow} isLoading={busy}>
                  Hubungkan
                </Button>
              )}
              <Button variant="secondary" onClick={testPrint} isLoading={busy}>
                Test print
              </Button>
            </ButtonGroup>
          </div>
        )}

        <div style={{ maxWidth: "var(--mp-sizes-56)" }}>
          <FormControl label="Lokasi printer" htmlFor="print-location">
            <Select
              id="print-location"
              isFullWidth
              value={location}
              onChange={(e) => changeLocation(e.target.value)}
              options={stations.map((st) => ({ value: st.code, label: st.name }))}
            />
          </FormControl>
        </div>

        <Toggle
          id="docket"
          checked={autoDocket}
          onChange={(e) => {
            setAutoDocket(e.target.checked);
            persistToggle(DOCKET_KEY, e.target.checked);
          }}
          label="Auto-print docket"
          description={`Hanya item ${location}`}
        />
        <Toggle
          id="checker"
          checked={autoChecker}
          onChange={(e) => {
            setAutoChecker(e.target.checked);
            persistToggle(CHECKER_KEY, e.target.checked);
          }}
          label="Auto-print table checker"
          description="Seluruh order — nyalakan di 1 station saja"
        />

        <Text size="body-small" style={secondary}>
          Biarkan halaman ini terbuka di tablet {(stations.find((st) => st.code === location)?.name ?? location).toLowerCase()}. Setiap pesanan baru (QR
          customer maupun manual) otomatis dicetak. Produk tanpa station dianggap Bar.
        </Text>
      </div>

      {failed.length > 0 && (
        <div style={stack("var(--mp-spacing-3)")}>
          <Banner variant="danger" title={`${failed.length} pesanan belum tercetak — printer terputus`}>
            Cetak ulang setelah printer tersambung lagi.
          </Banner>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{failedSortHead("order", "Order")}</TableHeaderCell>
                <TableHeaderCell>{failedSortHead("table", "Meja")}</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedFailed.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>{o.order_number}</TableCell>
                  <TableCell>{o.table_name_snapshot ?? "—"}</TableCell>
                  <TableCell align="right">
                    <Button
                      variant="secondary"
                      onClick={() => printOrder(o, { docket: true, checker: autoChecker, allowPrompt: true })}
                      isLoading={busy}
                    >
                      Cetak
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div>
            <Button variant="secondary" onClick={reprintFailed} isLoading={busy}>
              Coba cetak semua
            </Button>
          </div>
        </div>
      )}

      <section style={stack("var(--mp-spacing-3)")}>
        <Text as="h3" size="h3" weight="semiBold">
          Pesanan aktif
        </Text>
        {orders.length === 0 ? (
          <EmptyState inline title="Belum ada pesanan" />
        ) : (
          <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("order", "Order")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("table", "Meja")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("items", "Item")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("total", "Total")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("created", "Dibuat")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {orderRows.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>{o.order_number}</TableCell>
                  <TableCell>{o.table_name_snapshot ?? "—"}</TableCell>
                  <TableCell align="right">{o.order_items.length}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {formatRp(o.total)}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatDateTime(o.created_at)}</TableCell>
                  <TableCell>{o.printed_at ? <Badge color={badgeColor("printed")}>Tercetak</Badge> : "—"}</TableCell>
                  <TableCell align="right">
                    <Button
                      variant="secondary"
                      onClick={() => printOrder(o, { docket: true, checker: autoChecker })}
                      isLoading={busy}
                    >
                      Print
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {ordersPagination}
          </div>
        )}
      </section>
    </div>
  );
}
