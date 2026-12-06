import type { Metadata } from "next";
import { Geist, Inter, Geist_Mono } from "next/font/google";
import { ToastHost } from "@/pixel";
import "@/pixel/tokens/pixel-tokens.css";
import "./globals.css";
import "@/pixel/pixel.css";
import { SHELL_TINT_SCRIPT } from "@/lib/shell-tint";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Inter is Pixel 3's body font. src/pixel/patterns.css switches --font-sans to it on pages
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
  title: "Superp - F&B POS and operating system",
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
      suppressHydrationWarning
    >
      <head>
        {/* The shell colour picked in the account menu, set before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: SHELL_TINT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
