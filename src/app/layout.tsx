import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#f6f5fb",
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: "CRUX — Don't just copy the call. Know what kills it.",
  description:
    "The permission layer for social trades. Turn a belief into a live Centaur thesis, check crowd positioning, leader divergence and backer holdings, pass your guardrails, then arm a paper kill-switch on its wrong-if. Built on Centaur API v2.",
  applicationName: "CRUX",
  openGraph: {
    title: "CRUX — The permission layer for social trades",
    description:
      "Belief → live thesis → gate → paper kill-switch. Built live on Centaur API v2. Don't just copy the call — know what kills it.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
