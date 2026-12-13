import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";

import { ToastProvider } from "@/components/toast-provider";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OneSovereign",
  description: "Mortgage case document extraction",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-[var(--color-ink)]">
        <ToastProvider>
          <header className="glass sticky top-0 z-40 border-b border-[var(--color-line)] print:hidden">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
              <Link href="/" className="group flex items-center gap-2.5 text-[15px] font-medium tracking-tight">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-black text-[13px] font-semibold text-white transition-transform duration-150 group-hover:-rotate-6 group-active:scale-95">
                  O
                </span>
                OneSovereign
              </Link>
              <Link href="/" className="btn btn-ghost">
                Cases
              </Link>
            </div>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-10 pb-24 print:max-w-none print:p-0">{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
