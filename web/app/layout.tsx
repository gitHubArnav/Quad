import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { DM_Sans, Geist, Geist_Mono, IBM_Plex_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { LegalFooter } from "@/components/legal/LegalFooter";
import { env } from "@/lib/env";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const ibmPlexSans = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-ibm-plex-sans" });

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "Quad · UCLA clubs", template: "%s · Quad" },
  description: "Your clubs in one place, with recruitment dates, your applications and a calendar that keeps itself up to date.",
  openGraph: { title: "Quad", description: "Find your people. Find your place.", siteName: "Quad", type: "website" },
  icons: {
    icon: "/brand/quad-logo-light.png",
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
    <html lang="en" className={`h-full antialiased ${geist.variable} ${geistMono.variable} ${dmSans.variable} ${ibmPlexSans.variable}`} data-theme="system" data-font="ibm-plex" data-font-size="standard">
      <body className="min-h-full bg-paper font-ui text-ink">
        <Script id="quad-appearance-bootstrap" strategy="beforeInteractive">{`(function(){
  var key = "quad-appearance=";
  var cookie = document.cookie.split(";").map(function(part){ return part.trim(); }).find(function(part){ return part.indexOf(key) === 0; });
  var parts = [];
  try { parts = cookie ? decodeURIComponent(cookie.slice(key.length)).split("|") : []; } catch (e) {}
  var theme = ["system", "light", "dark"].indexOf(parts[0]) >= 0 ? parts[0] : "system";
  var font = ["quad", "geist", "dm-sans", "ibm-plex", "geist-mono"].indexOf(parts[1]) >= 0 ? parts[1] : "ibm-plex";
  var size = ["small", "standard", "large"].indexOf(parts[2]) >= 0 ? parts[2] : "standard";
  var root = document.documentElement;
  var authCookies = document.cookie.split(";").map(function(part){ return part.trim(); });
  root.dataset.authenticated = authCookies.some(function(part){ return /^sb-.+-auth-token(?:\\.\\d+)?=/.test(part); }) ? "true" : "false";
  root.dataset.theme = theme;
  root.dataset.font = font;
  root.dataset.fontSize = size;
  root.style.colorScheme = theme === "system" ? "light dark" : theme;
  var intro = document.querySelector('script[src="/quad-intro.js"]');
  if (intro) intro.dataset.theme = theme === "system" ? "auto" : theme;
  var dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  var icon = document.querySelector('link[rel~="icon"]');
  if (icon) icon.href = dark ? "/brand/quad-logo-dark.png" : "/brand/quad-logo-light.png";
  var meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
  meta.content = dark ? "#111827" : "#F4F2EC";
  meta.removeAttribute("media");
  document.querySelectorAll('meta[name="theme-color"]').forEach(function(item){ if (item !== meta) item.remove(); });
})();`}</Script>
        <Script
          src="/quad-intro.js"
          strategy="beforeInteractive"
          data-theme="auto"
        />
        <ToastProvider>
          <div className="flex min-h-dvh flex-col">
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
            <LegalFooter />
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}
