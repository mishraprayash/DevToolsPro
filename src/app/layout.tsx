import type { Metadata, Viewport } from "next";
import { Outfit, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { FeedbackModal } from '@/components/layout/FeedbackModal';
import { ShortcutsModal } from '@/components/layout/ShortcutsModal';
import { ServiceWorkerRegister } from '@/components/layout/ServiceWorkerRegister';
import { InactivityGuard } from '@/components/layout/InactivityGuard';
import { Toaster } from '@/components/ui/Toast';
import { ThemeSync } from "@/components/layout/ThemeSync";
import { tools } from '@/tools/registry';

export const viewport: Viewport = {
  themeColor: "#07070a",
};

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-plex",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DevTools Pro | Developer Utilities Platform",
  description: `${tools.length} production-grade developer utilities in one beautiful platform. JSON beautifier, Base64 encoder, JWT decoder, hash generator, and more.`,
  keywords: ["developer tools", "json beautifier", "base64 encoder", "jwt decoder", "hash generator", "regex tester", "devtools"],
  authors: [{ name: "DevTools Pro" }],
  manifest: "/manifest.json",
  applicationName: "DevTools Pro",
  appleWebApp: {
    capable: true,
    title: "DevTools Pro",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title: "DevTools Pro | Developer Utilities Platform",
    description: `${tools.length} production-grade developer utilities in one beautiful platform.`,
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${outfit.variable} ${ibmPlexSans.variable} ${jetbrainsMono.variable} min-h-screen flex flex-col bg-bg-primary text-text-primary antialiased`}>
        <ThemeSync />
        <Header />
        {children}
        <Footer />
        <CommandPalette />
        <ShortcutsModal />
        <FeedbackModal />
        <Toaster />
        <InactivityGuard />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}