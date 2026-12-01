"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, EmptyState } from "@/pixel";

// Shown when a signed-in account has no app access at all (neither back office
// nor crew app). Signs the user out so they can't linger in a gated shell.
export function NoAccessScreen() {
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.signOut().finally(() => setSignedOut(true));
  }, []);

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <EmptyState
        title="No access"
        description="Your account doesn't have access to any app yet. Ask an admin to grant you access."
        action={
          <Button variant="secondary" href="/login" isLoading={!signedOut}>
            Back to sign in
          </Button>
        }
      />
    </div>
  );
}
