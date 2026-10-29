import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Inter } from "next/font/google";
import Link from "next/link";
import { VisitBeacon } from "@/components/VisitBeacon";
import "./globals.css";

// Same type pairing as ai-idea-validator: an editorial serif for headings, Inter for reading, Plex Mono for figures.
const display = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AI Fit Check",
  description: "Plan where AI fits in an idea: split it into steps, answer a few questions, get the tech stack and its cost.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable} h-full motion-safe:scroll-smooth`}>
      <body className="relative flex min-h-full flex-col bg-background text-foreground antialiased">
        <header className="no-print mx-auto flex w-full max-w-[100rem] items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5 font-bold tracking-tight">
            <span className="ladder-mark size-6 rounded-md" aria-hidden="true" />
            AI Fit Check
          </Link>
        </header>
        <main className="mx-auto w-full max-w-[100rem] flex-1 px-4 pb-12 sm:px-6 lg:px-8">{children}</main>
        <VisitBeacon />
      </body>
    </html>
  );
}
