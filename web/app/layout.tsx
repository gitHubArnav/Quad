import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Script from "next/script";
import { DM_Sans, Geist, Geist_Mono, IBM_Plex_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { APPEARANCE_COOKIE, parseAppearance } from "@/lib/appearance";
import { env } from "@/lib/env";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const ibmPlexSans = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-ibm-plex-sans" });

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

export async function generateViewport(): Promise<Viewport> {
  const pref = parseAppearance((await cookies()).get(APPEARANCE_COOKIE)?.value);
  const dark = pref.theme === "dark";
  return {
    themeColor: pref.theme === "system"
      ? [
          { media: "(prefers-color-scheme: light)", color: "#F4F2EC" },
          { media: "(prefers-color-scheme: dark)", color: "#111827" },
        ]
      : dark ? "#111827" : "#F4F2EC",
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const pref = parseAppearance((await cookies()).get(APPEARANCE_COOKIE)?.value);
  return (
    <html lang="en" className={`h-full antialiased ${geist.variable} ${geistMono.variable} ${dmSans.variable} ${ibmPlexSans.variable}`} data-theme={pref.theme} data-font={pref.font} data-font-size={pref.size}>
      <body className="min-h-full bg-paper font-ui text-ink" style={{ colorScheme: pref.theme === "system" ? "light dark" : pref.theme }}>
        <Script
          src="/quad-intro.js"
          strategy="beforeInteractive"
          data-theme={pref.theme === "system" ? "auto" : pref.theme}
        />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
