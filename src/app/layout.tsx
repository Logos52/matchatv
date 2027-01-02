import type { Metadata, Viewport } from "next";

import { KEY } from "@/lib/my";
import { ABOUT, SITE } from "@/lib/site";
import "./matcha.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Matcha TV", template: "%s | Matcha TV" },
  description: ABOUT,
  applicationName: "Matcha TV",
  openGraph: { type: "website", siteName: "Matcha TV", title: "Matcha TV", description: ABOUT, locale: "en_US" },
  twitter: { card: "summary_large_image", title: "Matcha TV", description: ABOUT },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#111113" },
  ],
};

// Runs before the first paint: puts the chosen accent on, light or dark, and theater mode, and notes that this person has things stored
// here, so the page can wait with what is theirs until it knows. Storage can be blocked.
const boot = `try{var m=JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})||"null"),d=document.documentElement.dataset;if(m){d.me="";if(m.shade>=1&&m.shade<=5)d.matcha=m.shade;if(m.theme=="light"||m.theme=="dark")d.theme=m.theme;if(m.wide===true)d.wide=""}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script above writes on this element before React sees it.
    <html lang="en" data-matcha="2" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <link rel="preconnect" href="https://i.ytimg.com" />
      </head>
      <body>{children}</body>
    </html>
  );
}
