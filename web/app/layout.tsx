import type { Metadata, Viewport } from "next";
import { Geist_Mono, Google_Sans, Newsreader } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { env } from "@/lib/env";
import "./globals.css";

const googleSans = Google_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-google-sans", display: "swap" });
const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});
const geistMono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "Quad · UCLA clubs", template: "%s · Quad" },
  description: "Every UCLA club in one place, with recruitment dates, your applications and a calendar that keeps itself up to date.",
  openGraph: { title: "Quad", description: "Find your people. Find your place.", siteName: "Quad", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#F4F2EC",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${googleSans.variable} ${newsreader.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-paper font-ui text-ink">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
