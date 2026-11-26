"use client";

// Replaces the root layout when it crashes: plain HTML, bilingual, no app CSS.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ur" dir="rtl">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#faf7f1", color: "#1c2420", padding: 24, textAlign: "center" }}>
        <title>BijliBachat</title>
        <h1 style={{ fontSize: 22 }}>کچھ غلط ہو گیا</h1>
        <p lang="en" dir="ltr">Something went wrong. Your data is safe.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{ minHeight: 48, padding: "0 24px", borderRadius: 16, border: 0, background: "#14553a", color: "#fff", fontSize: 16 }}
        >
          دوبارہ کوشش کریں / Try again
        </button>
      </body>
    </html>
  );
}
