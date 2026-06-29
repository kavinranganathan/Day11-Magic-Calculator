import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "360° — the calculator that understands everything",
  description:
    "A natural-language, unit-aware calculator. Add days to hours, rupees to lakhs, degrees to turns, kilometers to miles — it just works.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
      </body>
    </html>
  );
}
