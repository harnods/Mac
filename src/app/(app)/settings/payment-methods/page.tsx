import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { EmptyState, Page } from "@/pixel";
import { NewPaymentMethodButton, PaymentMethodsTable } from "@/components/settings/payment-methods-manager";

export const dynamic = "force-dynamic";

export default async function PaymentMethodsPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "sales");
  if (!perms.open) {
    return (
      <Page title="Payment methods">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }

  const canCreate = perms.create;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Payment methods" actions={canCreate ? <NewPaymentMethodButton /> : undefined}>
        <NoViewState />
      </Page>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.from("payment_methods").select("id, name").order("name");
  const methods = (data ?? []) as { id: string; name: string }[];

  return (
    <Page title="Payment methods" actions={canCreate ? <NewPaymentMethodButton /> : undefined}>
      {methods.length === 0 ? (
        <EmptyState
          title="No payment methods"
          description="Payment methods will appear here."
          action={canCreate ? <NewPaymentMethodButton variant="secondary" /> : undefined}
        />
      ) : (
        <PaymentMethodsTable methods={methods} canEdit={perms.edit} canDelete={perms.delete} />
      )}
    </Page>
  );
}
