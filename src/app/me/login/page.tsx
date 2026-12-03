import { getBusinessBrand } from "@/app/actions/business-settings";
import { CrewLogin } from "./crew-login";

export const dynamic = "force-dynamic";

export default async function CrewLoginPage() {
  const brand = await getBusinessBrand();
  return <CrewLogin logoUrl={brand.logoUrl} businessName={brand.name} />;
}
