import type { Metadata, Viewport } from "next";
import { Anton, Figtree, Geist, Geist_Mono, Schibsted_Grotesk } from "next/font/google";
import { AppProvider } from "@/components/app-provider";
import { Toaster } from "@/components/ui/sonner";
import { JsonLd } from "@/components/marketing/json-ld";
import { site } from "@/config/site";
import "./globals.css";

const body = Geist({ variable: "--font-body", subsets: ["latin"] });
// Headlines: a round geometric sans at weight 500, close to Mixpanel's Apercu.
const display = Figtree({ variable: "--font-display", subsets: ["latin"] });
// The marketing site: a grotesk with newspaper roots, exact and a little warm.
const marketing = Schibsted_Grotesk({ variable: "--font-marketing", subsets: ["latin"] });
const numbers = Geist_Mono({ variable: "--font-numbers", subsets: ["latin"] });
// Poster type for the landing hero and closing call, the client's Modash reference.
const poster = Anton({ variable: "--font-poster", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: `${site.name}: India's human-verified creator database`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  metadataBase: new URL(site.url),
  openGraph: { siteName: site.name, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#2f594b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${body.variable} ${display.variable} ${marketing.variable} ${numbers.variable} ${poster.variable} antialiased`}>
      <body>
        <JsonLd data={{
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "Organization", "@id": `${site.url}/#org`, name: site.name, url: site.url, logo: `${site.url}/icon.png`, description: site.description, areaServed: "IN" },
            { "@type": "WebSite", "@id": `${site.url}/#website`, name: site.name, url: site.url, publisher: { "@id": `${site.url}/#org` }, inLanguage: "en-IN" },
          ],
        }} />
        <AppProvider>
          {children}
          <Toaster position="bottom-right" />
        </AppProvider>
      </body>
    </html>
  );
}
