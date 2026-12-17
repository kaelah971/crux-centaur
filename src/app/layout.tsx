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
  title: "CRUX — Check the trade before you copy it",
  description:
    "A permission layer for social trades. Turn a market belief into a live Centaur thesis, test it against your own rules, and track it in a paper portfolio with a clear invalidation rule. Built on Centaur API v2.",
  applicationName: "CRUX",
  openGraph: {
    title: "CRUX — A permission layer for social trades",
    description:
      "Turn a belief into a live Centaur thesis, test it against your rules, and track it in a paper portfolio until the thesis is invalidated. Built live on Centaur API v2.",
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
