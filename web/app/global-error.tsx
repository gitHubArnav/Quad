"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#F4F2EC", color: "#131B2C", fontFamily: "system-ui, sans-serif", padding: "96px 16px" }}>
        <div style={{ maxWidth: 480, margin: "0 auto" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 500 }}>Something went wrong</h1>
          <p style={{ marginTop: 24, display: "flex", gap: 8 }}>
            <button onClick={reset} style={{ height: 36, padding: "0 14px", background: "#2963A2", color: "#fff", border: 0, borderRadius: 4, fontWeight: 500 }}>
              Try again
            </button>
            <a href="/for-you" style={{ height: 36, padding: "0 14px", display: "inline-flex", alignItems: "center", color: "#3E4657" }}>
              Go to Dashboard
            </a>
          </p>
        </div>
      </body>
    </html>
  );
}
