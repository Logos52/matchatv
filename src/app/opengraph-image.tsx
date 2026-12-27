import { ImageResponse } from "next/og";

export const alt = "Matcha TV";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 28, background: "#f5f5f7", color: "#1d1d1f" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: 72, borderRadius: 36, background: "#ffffff", border: "1px solid #e3e3e8" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
            <div style={{ width: 96, height: 96, borderRadius: 48, background: "#a5b886" }} />
            <div style={{ fontSize: 92, fontWeight: 700, letterSpacing: -3 }}>Matcha TV</div>
          </div>
          <div style={{ marginTop: 36, fontSize: 40, lineHeight: 1.35, color: "#58585d", maxWidth: 900 }}>A quiet way to watch YouTube. Good channels, sorted. Notes that keep their moment.</div>
        </div>
      </div>
    ),
    size,
  );
}
