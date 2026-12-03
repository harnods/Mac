import { getBusinessBrand } from "@/app/actions/business-settings";
import { LoginCard } from "./login-card";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const brand = await getBusinessBrand();
  return <LoginCard logoUrl={brand.logoUrl} businessName={brand.name} />;
}
