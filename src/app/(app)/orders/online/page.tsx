import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { getOnlineOrders } from "@/app/actions/online-order";
import { OnlineOrdersBoard } from "@/components/orders/online-orders-board";
import { EmptyState, Page } from "@/pixel";
import { RefreshButton } from "@/components/shared/refresh-button";

export const dynamic = "force-dynamic";

export default async function OnlineOrdersPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "sales");
  if (!perms.view && !perms.create && !perms.edit) {
    return (
      <Page title="Online orders">
        <EmptyState title="No access" description="Your role can't view online orders. Ask an admin for access." />
      </Page>
    );
  }
  const orders = await getOnlineOrders();

  return (
    <Page title="Online orders" actions={<RefreshButton />}>
      <OnlineOrdersBoard orders={orders} canEdit={perms.edit} />
    </Page>
  );
}
