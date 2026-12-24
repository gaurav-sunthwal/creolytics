import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { AppProvider } from "@/components/app-provider";
import { Toaster } from "@/components/ui/sonner";
import { JsonLd } from "@/components/marketing/json-ld";
import { site } from "@/config/site";
import "./globals.css";

// One typeface for the website and every portal, as the client asked.
const body = Schibsted_Grotesk({ variable: "--font-body", subsets: ["latin"] });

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
    <html lang="en" data-scroll-behavior="smooth" className={`${body.variable} antialiased`}>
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
