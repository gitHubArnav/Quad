import type { Metadata } from "next";
import { Geist_Mono, Google_Sans, Newsreader } from "next/font/google";
import "./globals.css";

const googleSans = Google_Sans({ subsets: ["latin"], display: "swap", variable: "--font-ui", adjustFontFallback: false });
const newsreader = Newsreader({ subsets: ["latin"], display: "swap", variable: "--font-display", adjustFontFallback: false });
const geistMono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-mono", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Quad — UCLA Clubs",
  description: "Browse UCLA student clubs by major, interest, and schedule.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${googleSans.className} ${newsreader.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
