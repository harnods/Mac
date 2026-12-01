import { Button, EmptyState, Page } from "@/pixel";

// notFound() anywhere in the back office.
export default function NotFound() {
  return (
    <Page title="Not found">
      <EmptyState
        title="Page not found"
        description="It may have been deleted, or the link is wrong."
        action={
          <Button variant="secondary" href="/">
            Go to home
          </Button>
        }
      />
    </Page>
  );
}
