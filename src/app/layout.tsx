import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/jersey-10/latin-400.css";
import "@fontsource-variable/manrope/wght.css";
import "./globals.css";
import { PageTransition, ReplayDock, SiteFooter, SiteHeader } from "@/components/Shell";

export const metadata: Metadata = {
  title: "BIO BROWN — Smart food packaging",
  description:
    "Smart cauliflower packaging prototype combining moisture management, natural pH-responsive indicators, electronic sensors and AI-assisted image analysis.",
};

export const viewport: Viewport = { themeColor: "#F3E5DF", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:bg-white focus:p-3">
          Skip to content
        </a>
        <SiteHeader />
        <PageTransition>{children}</PageTransition>
        <SiteFooter />
        <ReplayDock />
      </body>
    </html>
  );
}
