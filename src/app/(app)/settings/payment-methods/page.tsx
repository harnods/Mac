import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { EmptyState, Page } from "@/pixel";
import { NewPaymentMethodButton, PaymentMethodsTable } from "@/components/settings/payment-methods-manager";

export const dynamic = "force-dynamic";

export default async function PaymentMethodsPage() {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SALES_READ)) {
    return (
      <Page title="Payment methods">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.from("payment_methods").select("id, name").order("name");
  const methods = (data ?? []) as { id: string; name: string }[];
  const canEdit = can(profile, P.SALES_WRITE);

  return (
    <Page title="Payment methods" actions={canEdit ? <NewPaymentMethodButton /> : undefined}>
      {methods.length === 0 ? (
        <EmptyState
          title="No payment methods"
          description="Payment methods will appear here."
          action={canEdit ? <NewPaymentMethodButton variant="secondary" /> : undefined}
        />
      ) : (
        <PaymentMethodsTable methods={methods} canEdit={canEdit} />
      )}
    </Page>
  );
}
