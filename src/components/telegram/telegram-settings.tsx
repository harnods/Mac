"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Banner,
  Button,
  DetailBody,
  DetailSection,
  EmptyState,
  InfoList,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TextLink,
  toast,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { GroupPicker, type TelegramGroup } from "@/components/telegram/group-picker";
import { TelegramLinkButton } from "@/components/telegram/telegram-link-button";
import { registerWebhook, setPurchaseRequestGroup, setSupplierGroup, type WebhookStatus } from "@/app/actions/telegram";
import { formatDate } from "@/lib/format";

export type SupplierGroupRow = { id: string; name: string; chatId: number | null };
export type LinkedAccountRow = { profileId: string; name: string; telegram: string; linkedAt: string };

const note = { color: "var(--mp-colors-text-secondary)" };

/**
 * The Telegram settings body: the bot and its webhook, the purchase request
 * group, a group per supplier, and the linked accounts. The page title is the
 * Page's.
 */
export function TelegramSettings({
  status,
  groups,
  prChatId,
  suppliers,
  accounts,
  myTelegram,
}: {
  status: WebhookStatus;
  groups: TelegramGroup[];
  prChatId: number | null;
  suppliers: SupplierGroupRow[];
  accounts: LinkedAccountRow[];
  myTelegram: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const filtered = suppliers.filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()));
  const { rows: sortedSuppliers, sortHead } = useTableSort(filtered, {
    supplier: { type: "text", value: (s) => s.name },
    group: { type: "text", value: (s) => groups.find((g) => g.chatId === s.chatId)?.title },
  });
  const { pageRows, pagination } = useLocalPagedRows(sortedSuppliers);
  const { rows: sortedAccounts, sortHead: accountSortHead } = useTableSort(accounts, {
    name: { type: "text", value: (a) => a.name },
    telegram: { type: "text", value: (a) => a.telegram },
    linked: { type: "date", value: (a) => a.linkedAt },
  });
  const webhookOk = !!status.webhookUrl && status.webhookUrl === status.expectedUrl;
  const httpsBase = !!status.expectedUrl?.startsWith("https://");

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) {
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        // A bot / settings call failing on the server: no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(success);
      router.refresh();
    });
  }

  return (
    <DetailBody>
      <DetailSection title="Bot">
        {!status.configured ? (
          <Banner variant="warning">
            Bot belum dikonfigurasi. Isi TELEGRAM_BOT_TOKEN dan TELEGRAM_WEBHOOK_SECRET di environment.
          </Banner>
        ) : (
          <>
            <InfoList
              rows={[
                {
                  label: "Bot",
                  value: status.username ? (
                    <TextLink href={`https://t.me/${status.username}`} target="_blank" rel="noopener noreferrer">
                      @{status.username}
                    </TextLink>
                  ) : null,
                },
                {
                  label: "Webhook",
                  value: (
                    <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                      {webhookOk ? (
                        <Badge color="completed">Aktif</Badge>
                      ) : status.webhookUrl ? (
                        <>
                          <Badge color="warning">Salah alamat</Badge>
                          <Text as="span">mengarah ke {status.webhookUrl}</Text>
                        </>
                      ) : (
                        <Badge color="announcement">Belum dipasang</Badge>
                      )}
                    </span>
                  ),
                },
                {
                  label: "Update menunggu",
                  value: String(status.pending),
                  hidden: status.pending <= 0,
                },
              ]}
            />
            {status.lastError && <Banner variant="warning">Error terakhir: {status.lastError}</Banner>}
            {!webhookOk && httpsBase && (
              <div>
                <Button
                  variant="secondary"
                  isLoading={pending}
                  onClick={() => run(registerWebhook, "Webhook dipasang")}
                >
                  Pasang webhook ke {status.expectedUrl}
                </Button>
              </div>
            )}
            {!httpsBase && (
              <Text size="body-small" style={note}>
                Webhook butuh URL publik (APP_BASE_URL https). Untuk local, jalankan node scripts/telegram-poll.mjs.
              </Text>
            )}
          </>
        )}
        <Text size="body-small" style={note}>
          Tambahkan bot ke grup Telegram (grup Purchase Requests dan satu grup per supplier). Grup akan otomatis
          muncul di pilihan di bawah.
        </Text>
      </DetailSection>

      <DetailSection title="Grup Purchase Requests">
        <div style={{ maxWidth: "var(--form-max-width)" }}>
          <GroupPicker
            ariaLabel="Grup Purchase Requests"
            groups={groups}
            value={prChatId}
            disabled={pending}
            onChange={(id) => run(() => setPurchaseRequestGroup(id), "Grup Purchase Requests disimpan")}
          />
        </div>
      </DetailSection>

      <DetailSection
        title="Grup per supplier"
        actions={
          suppliers.length > 0 ? (
            <Input
              variant="search"
              aria-label="Search suppliers"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onClear={() => setQ("")}
              style={{ minWidth: "var(--mp-spacing-64)" }}
            />
          ) : undefined
        }
      >
        {suppliers.length === 0 ? (
          <EmptyState
            inline
            title="Belum ada supplier"
            description="Supplier akan muncul di sini."
            action={
              <Button variant="secondary" href="/purchasing/suppliers">
                Tambah supplier
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            inline
            title="No results found"
            description="Try another search."
            action={
              <Button variant="secondary" onClick={() => setQ("")}>
                Clear all filters
              </Button>
            }
          />
        ) : (
          <div>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>{sortHead("supplier", "Supplier")}</TableHeaderCell>
                  <TableHeaderCell>{sortHead("group", "Grup Telegram")}</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Button variant="textLink" href={`/purchasing/suppliers/${s.id}`}>
                        {s.name}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <div style={{ maxWidth: "var(--mp-sizes-65)" }}>
                        <GroupPicker
                          ariaLabel={`Grup Telegram ${s.name}`}
                          groups={groups}
                          value={s.chatId}
                          disabled={pending}
                          onChange={(id) => run(() => setSupplierGroup(s.id, id), `Grup ${s.name} disimpan`)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {pagination}
          </div>
        )}
      </DetailSection>

      <DetailSection title="Akun terhubung">
        <TelegramLinkButton linkedAs={myTelegram} />
        {accounts.length === 0 ? (
          <Text style={note}>
            Belum ada karyawan yang terhubung. Karyawan menghubungkan akunnya dari halaman Profile (aplikasi crew) atau
            dari sini.
          </Text>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{accountSortHead("name", "Nama")}</TableHeaderCell>
                <TableHeaderCell>{accountSortHead("telegram", "Telegram")}</TableHeaderCell>
                <TableHeaderCell>{accountSortHead("linked", "Terhubung")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedAccounts.map((a) => (
                <TableRow key={a.profileId}>
                  <TableCell>{a.name}</TableCell>
                  <TableCell>{a.telegram}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatDate(a.linkedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DetailSection>
    </DetailBody>
  );
}
