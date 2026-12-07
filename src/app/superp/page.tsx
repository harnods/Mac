import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { SuperpLanding } from "./superp-landing";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["700", "800"],
});

const TITLE = "Superp - Back office for cafes: recipes, stock, purchasing, HR & payroll";
const DESC =
  "Superp keeps your menu, recipes, stock, purchasing, sales and crew in one back office. Store and HR apps plus a crew app for every phone. Free trial, no credit card required.";

export const metadata: Metadata = {
  metadataBase: new URL("https://superp.app"),
  title: TITLE,
  description: DESC,
  applicationName: "Superp",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  icons: { icon: "/superp-mark.svg" },
  openGraph: { title: TITLE, description: DESC, url: "https://superp.app", siteName: "Superp", type: "website" },
};

export default function SuperpHome() {
  return (
    <div className={bricolage.variable} style={{ width: "100%" }}>
      <SuperpLanding />
    </div>
  );
}
