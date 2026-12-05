import { ImageResponse } from "next/og";

export const alt = "Matcha TV: YouTube arranged like TV";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Site-wide share card. Routes without their own image (everything but /watch) inherit it.
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#ffffff", color: "#1d1d1f" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <svg width="112" height="112" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="8" fill="#1d1d1f" />
            <path fill="#ffffff" d="M12 9l12 7-12 7z" />
          </svg>
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>Matcha TV</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1, maxWidth: 980 }}>YouTube, arranged like TV</div>
          <div style={{ fontSize: 32, color: "#6e6e73" }}>Networks that carry shows. No accounts.</div>
        </div>
      </div>
    ),
    size,
  );
}
