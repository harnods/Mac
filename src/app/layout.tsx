import type { Metadata } from "next";
import { Geist, Inter, Geist_Mono } from "next/font/google";
import { ToastHost } from "@/components/app-ui/toast-host";
import "./pixel-tokens.css";
import "./globals.css";
import "@/components/pixel/pixel-library.css";
import "@/components/app-ui/app-ui.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Inter is Pixel 3's body font. app-ui.css switches --font-sans to it on pages
// that render the Pixel back-office shell; public pages keep Geist.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mac — Cafe Management System",
  description: "Inventory and operations management for cafes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-panda-theme="next"
      data-product-theme="enterprise"
      data-color-mode="light"
      className={`${geistSans.variable} ${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
