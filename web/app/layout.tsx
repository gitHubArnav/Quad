import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui/Toast";
import { env } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "Quad · UCLA clubs", template: "%s · Quad" },
  description: "Every UCLA club in one place, with recruitment dates, your applications and a calendar that keeps itself up to date.",
  openGraph: { title: "Quad", description: "Find your people. Find your place.", siteName: "Quad", type: "website" },
  icons: {
    icon: [
      { url: "/brand/quad-logo-light.png", media: "(prefers-color-scheme: light)", type: "image/png" },
      { url: "/brand/quad-logo-dark.png", media: "(prefers-color-scheme: dark)", type: "image/png" },
    ],
    apple: "/brand/quad-logo-light.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F2EC" },
    { media: "(prefers-color-scheme: dark)", color: "#111827" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-paper font-ui text-ink" style={{ colorScheme: "light dark" }}>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
