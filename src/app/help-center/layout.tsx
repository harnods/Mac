import type { Metadata } from "next";
import "./help-center.css";

export const metadata: Metadata = {
  title: "Superp Help Center",
  description: "Learn how to set up Superp, manage your store and your crew, and get answers fast.",
};

export default function HelpCenterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
