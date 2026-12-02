import { EmptyState } from "@/pixel";

/**
 * In place of a list for a role that can add entries but not view them
 * (Add without View). The page keeps its Add button in the title bar.
 */
export function NoViewState() {
  return (
    <EmptyState
      title="You don't have permission to view the data"
      description="Your role can add new entries here, but not view them. Ask an admin for access."
    />
  );
}
