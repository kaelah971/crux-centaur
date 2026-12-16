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
  themeColor: "#f2f1f7",
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: "CRUX — Exit-Liquidity Radar & Thesis Kill-Switch",
  description:
    "Check social trades against live crowd positioning, leader divergence and structured theses before you enter — then arm a kill-switch on the thesis' wrong-if condition. Built on Centaur API v2.",
  applicationName: "CRUX",
  openGraph: {
    title: "CRUX — Signal permission layer for social trades",
    description:
      "Exit-Liquidity Radar & Thesis Kill-Switch, built live on Centaur API v2. Don't just copy the call — know what kills it.",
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
