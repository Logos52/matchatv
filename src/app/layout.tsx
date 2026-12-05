import type { Metadata, Viewport } from "next";

import { Shell } from "@/components/shell";
import { getTiers } from "@/lib/matcha/store";
import "./globals.css";

const description = "YouTube arranged like TV: networks that carry shows. No accounts.";

// Absolute base for og:image and canonical URLs: explicit site URL, then Vercel's production host.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Matcha TV", template: "%s | Matcha TV" },
  description,
  applicationName: "Matcha TV",
  keywords: ["YouTube", "networks", "shows", "talks", "lectures", "documentaries"],
  openGraph: { type: "website", siteName: "Matcha TV", title: "Matcha TV", description, locale: "en_US" },
  twitter: { card: "summary_large_image", title: "Matcha TV", description },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#ffffff",
};

// Runs before first paint: applies the saved theme so it does not flash.
// Storage can throw (blocked cookies, some private modes), so the defaults stay on failure.
const bootScript =
  "try{var d=document.documentElement,s=localStorage;d.dataset.theme=s.getItem('oht.theme')==='dark'?'dark':'light'}catch(e){}";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: bootScript sets data-theme before React hydrates.
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="min-h-full">
        <Shell tiers={getTiers().map(({ id, name }) => ({ id, name }))}>{children}</Shell>
      </body>
    </html>
  );
}
