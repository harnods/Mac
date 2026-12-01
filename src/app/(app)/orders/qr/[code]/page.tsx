import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Page } from "@/pixel";
import { QrPrintCard, QrPrintButton } from "./qr-print-card";

export const dynamic = "force-dynamic";

export default async function TableQrPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = await createClient();

  const { data: table } = await supabase
    .from("tables")
    .select("id, name, code")
    .eq("code", code)
    .maybeSingle();

  if (!table) notFound();

  return (
    <Page
      title={`QR ${table.name as string}`}
      breadcrumb={[{ label: "POS", href: "/orders" }]}
      actions={<QrPrintButton />}
    >
      <QrPrintCard name={table.name as string} code={table.code as string} />
    </Page>
  );
}
