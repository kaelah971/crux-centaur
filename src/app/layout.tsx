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
  title: "CRUX — One belief in. One checked trade out.",
  description:
    "The permission layer for agentic social trades. Turn one belief into a rule-checked recommended trade with a written invalidation rule. Built on Centaur API v2. Paper portfolio only.",
  applicationName: "CRUX",
  openGraph: {
    title: "CRUX — One belief in. One checked trade out.",
    description:
      "Say what you believe. Get one recommended trade, checked against your rules, with what proves it wrong. Agents can call the same check. Built on Centaur API v2.",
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
