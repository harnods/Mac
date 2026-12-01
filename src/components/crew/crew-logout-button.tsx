"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/pixel";
import { createClient } from "@/lib/supabase/client";

export function CrewLogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  async function logout() {
    setLoading(true);
    await createClient().auth.signOut();
    router.push("/me/login");
    router.refresh();
  }
  return (
    <Button variant="secondary" isLoading={loading} onClick={logout}>
      Log out
    </Button>
  );
}
