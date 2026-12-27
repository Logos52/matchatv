import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="none" style={{ paddingTop: "30vh" }}>
      <b>There’s nothing at this address</b>
      <p>The page may have moved, or the video isn’t on Matcha TV.</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="btn" href="/">Go to Home</a>
    </main>
  );
}
