import type { Metadata } from "next";
import { Playfair_Display, DM_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Moksha Harvest | Pure • Natural • Authentic Homemade Foods",
    template: "%s | Moksha Harvest",
  },
  description:
    "Discover homemade pickles, traditional Karnataka chutney powders, natural food powders, wholesome millets, and crisp freeze-dried fruits. Made with Care for Better Living.",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Moksha Harvest",
    title: "Moksha Harvest — Pure • Natural • Authentic",
    description:
      "Homemade Indian food products and natural powders crafted with care for better living.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Moksha Harvest",
    url: siteUrl,
    sameAs: ["https://www.instagram.com/moksha_harvest/"],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+91-9482893969",
      contactType: "customer service",
      areaServed: "IN",
    },
  };

  return (
    <html lang="en" className={`${playfair.variable} ${dmSans.variable} antialiased`}>
      <body className="flex min-h-screen flex-col bg-[#F8F3E7] text-[#202B23]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <AppProviders>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </AppProviders>
      </body>
    </html>
  );
}
