import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { AppHeader } from "@/components/layout/AppHeader";
import "./globals.css";

// Variable font: every weight from 200 to 800 on one file.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Order Desk",
    template: "%s | Order Desk",
  },
  description: "Manual order entry and unified order listing for the ERP admin.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-surface px-4 py-2 text-label text-ink shadow-raised focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <AppHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
      </body>
    </html>
  );
}
