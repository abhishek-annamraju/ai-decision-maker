import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Fit Check",
  description: "A decision game: break an idea into steps and decide where AI pays for itself.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <body className="flex min-h-full flex-col bg-background text-foreground antialiased">
        <header className="no-print mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="inline-flex items-center gap-2.5 font-bold tracking-tight">
            <span className="ladder-mark size-6 rounded-md" aria-hidden="true" />
            AI Fit Check
          </Link>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12">{children}</main>
      </body>
    </html>
  );
}
