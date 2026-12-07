import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Button, EmptyState, Page } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { NoViewState } from "@/components/shared/no-view-state";

/**
 * Who may see a Bookings page (the list, the calendar, preparation): no access,
 * add only (the New booking button, nothing listed), or the page itself.
 */
export async function bookingsAccess(title: string): Promise<{ blocked: React.ReactNode; newButton?: undefined } | { blocked: null; newButton: React.ReactNode }> {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "bookings");
  if (!perms.open) {
    return {
      blocked: (
        <Page title={title}>
          <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
        </Page>
      ),
    };
  }
  const newButton = perms.create ? (
    <Button href="/bookings/new" leftIcon={<Plus size={20} aria-hidden="true" />}>
      New booking
    </Button>
  ) : undefined;
  if (!perms.view) {
    return {
      blocked: (
        <Page title={title} actions={newButton}>
          <NoViewState />
        </Page>
      ),
    };
  }
  return { blocked: null, newButton };
}
