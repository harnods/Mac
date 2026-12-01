import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, Page } from "@/pixel";
import { NewTableButton, TableManager, type TableRow } from "@/components/settings/table-manager";

export const dynamic = "force-dynamic";

export default async function TablesSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const { data } = await supabase
    .from("tables")
    .select("id, name, code")
    .order("name");

  const tables = (data ?? []) as unknown as TableRow[];

  return (
    <Page title="Tables & QR" actions={<NewTableButton />}>
      {tables.length === 0 ? (
        <EmptyState
          title="No tables"
          description="Tables will appear here."
          action={<NewTableButton variant="secondary" />}
        />
      ) : (
        <Suspense fallback={null}>
          <TableManager initialTables={tables} />
        </Suspense>
      )}
    </Page>
  );
}
