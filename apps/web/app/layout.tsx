import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GoogleGate } from "@/components/google-gate";
import { OpeningGate } from "@/components/opening-gate";
import { ServiceWorker } from "@/components/service-worker";
import { Toaster } from "@/components/ui/toaster";
import { SITE } from "@/lib/site";
import "@/styles/index.css";

export const metadata: Metadata = {
  title: { default: SITE.title, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" },
  icons: { icon: ["/icon.svg", "/icon-192.png"], apple: "/apple-icon.png" },
};

export const viewport: Viewport = { themeColor: SITE.themeColor, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={GeistSans.variable} suppressHydrationWarning>
      <body>
        <OpeningGate />
        {children}
        <GoogleGate />
        <Toaster />
        <ServiceWorker />
      </body>
    </html>
  );
}
