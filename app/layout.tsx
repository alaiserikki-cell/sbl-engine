import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";

// Display: condensed, chunky grotesk for headlines. Body: clean neo-grotesk.
const display = Bricolage_Grotesque({
  variable: "--font-display-face",
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
});

const body = Instrument_Sans({
  variable: "--font-body-face",
  subsets: ["latin"],
});

const mono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SBL.so Content Distribution Engine",
  description: "One piece of content to channel-native posts, with human approval, simulated scheduling and tracked links.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        {/* Page-load circular wipe (CSS only, ignores clicks, skipped with reduced motion). */}
        <div aria-hidden className="intro-wipe" />
        {children}
      </body>
    </html>
  );
}
