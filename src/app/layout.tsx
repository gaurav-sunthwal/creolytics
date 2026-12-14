import type { Metadata } from "next";
import { Anek_Latin, Geist, Geist_Mono } from "next/font/google";
import { AppProvider } from "@/components/app-provider";
import { Toaster } from "@/components/ui/sonner";
import { site } from "@/config/site";
import "./globals.css";

const body = Geist({ variable: "--font-body", subsets: ["latin"] });
// Marketing headlines only. Ek Type, an Indian foundry, drew Anek for Indian scripts.
const display = Anek_Latin({ variable: "--font-anek", subsets: ["latin"], axes: ["wdth"] });
const numbers = Geist_Mono({ variable: "--font-numbers", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${site.name}: India's human-verified creator database`, template: `%s | ${site.name}` },
  description: site.description,
  metadataBase: new URL(site.url),
  openGraph: { siteName: site.name, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${numbers.variable} antialiased`}>
      <body>
        <AppProvider>
          {children}
          <Toaster position="bottom-right" />
        </AppProvider>
      </body>
    </html>
  );
}
