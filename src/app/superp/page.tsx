import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { SuperpLanding } from "./superp-landing";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["700", "800"],
});

const TITLE = "Superp - The back office for F&B, alongside your POS";
const DESC =
  "Your POS rings up the sale. Superp runs the back of house: recipes and food cost, stock, purchasing, bookings, reports, crew and payroll. Free trial, no credit card required.";

export const metadata: Metadata = {
  metadataBase: new URL("https://superp.app"),
  title: TITLE,
  description: DESC,
  applicationName: "Superp",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { title: TITLE, description: DESC, url: "https://superp.app", siteName: "Superp", type: "website" },
};

export default function SuperpHome() {
  return (
    <div className={bricolage.variable} style={{ width: "100%" }}>
      <SuperpLanding />
    </div>
  );
}
