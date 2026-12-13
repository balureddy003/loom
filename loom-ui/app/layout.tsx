import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AppShell } from "@/components/loom/app-shell";
import { StoreProvider } from "@/lib/store";
import { DemoSessionProvider } from "@/lib/demo-session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Loom",
  description: "An AI software factory: understand, commission, change, verify, learn.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
        <DemoSessionProvider><StoreProvider><AppShell>{children}</AppShell></StoreProvider></DemoSessionProvider>
      </body>
    </html>
  );
}
