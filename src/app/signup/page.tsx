import { notFound } from "next/navigation";
import { signupEnabled } from "@/lib/provision-tenant";
import { SignUpCard } from "./signup-card";

export const dynamic = "force-dynamic";

/** Public sign-up for a new cafe. Only on deployments with SIGNUP_ENABLED=true. */
export default function SignUpPage() {
  if (!signupEnabled()) notFound();
  return <SignUpCard />;
}
