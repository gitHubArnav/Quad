import { ImageResponse } from "next/og";

export const alt = "Quad. Find your people. Find your place.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// OG image (Part 5.9): lockup top-left, display headline bottom-left, 1px rule frame inset 24px.
// Uses the system serif fallback for the headline; ImageResponse cannot load next/font.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#F4F2EC", padding: 24 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", border: "1px solid #DCD8CD", padding: 24 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 11 }}>
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <rect x="3.25" y="3.25" width="21.5" height="21.5" rx="5.5" stroke="#131B2C" strokeWidth="2.5" />
              <rect x="7.5" y="7.5" width="7" height="7" rx="1.75" fill="#2963A2" />
              <path d="M17.5 17.5 L28.5 28.5" stroke="#131B2C" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.045em", color: "#131B2C", lineHeight: 1, paddingBottom: 6 }}>quad</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontFamily: "Georgia, serif", fontSize: 64, lineHeight: 1.08, color: "#131B2C", letterSpacing: "-0.02em" }}>
            <span>Find your people.</span>
            <span style={{ fontStyle: "italic" }}>Find your place.</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
