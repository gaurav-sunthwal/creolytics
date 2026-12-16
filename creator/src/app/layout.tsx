import type { Metadata, Viewport } from "next";
import { Figtree, Geist, Geist_Mono } from "next/font/google";
import { AppProvider } from "@/components/app-provider";
import { Toaster } from "@/components/ui/sonner";
import { site } from "@/config/site";
import "./globals.css";

const body = Geist({ variable: "--font-body", subsets: ["latin"] });
const display = Figtree({ variable: "--font-display", subsets: ["latin"] });
const numbers = Geist_Mono({ variable: "--font-numbers", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${site.title}: paid work from Indian brands`, template: `%s | ${site.title}` },
  description: site.description,
  metadataBase: new URL(site.url),
  openGraph: { siteName: site.title, type: "website", locale: "en_IN" },
};

export const viewport: Viewport = { themeColor: "#2f594b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${numbers.variable} antialiased`}>
      <body><AppProvider>{children}<Toaster position="bottom-right" /></AppProvider></body>
    </html>
  );
}
