import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { getOnlineOrders } from "@/app/actions/online-order";
import { OnlineOrdersBoard } from "@/components/orders/online-orders-board";
import { EmptyState, Page } from "@/pixel";
import { RefreshButton } from "@/components/shared/refresh-button";

export const dynamic = "force-dynamic";

export default async function OnlineOrdersPage() {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SALES_READ) && !can(profile, P.SALES_WRITE)) {
    return (
      <Page title="Online orders">
        <EmptyState title="No access" description="Your role can't view online orders. Ask an admin for access." />
      </Page>
    );
  }
  const orders = await getOnlineOrders();

  return (
    <Page title="Online orders" actions={<RefreshButton />}>
      <OnlineOrdersBoard orders={orders} />
    </Page>
  );
}
