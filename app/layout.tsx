import type { Metadata } from "next";
import { Quicksand, Nunito } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import AppInitializer from "@/components/AppInitializer";
import AuthProvider from "@/components/auth/AuthProvider";
import PWARegistration from '@/components/PWARegistration';
import "./globals.css";

const softSans = Quicksand({
  variable: "--font-soft-sans",
  subsets: ["latin"],
  display: "swap",
});

const softData = Nunito({
  variable: "--font-soft-data",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cookeeps - Order Management PWA",
  description: "Automated order tracking, inventory management, and deadline alerts.",
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${softSans.variable} ${softData.variable} h-full antialiased`}
    >
      <body 
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-brand-bg text-brand-primary font-sans"
      >
        {/* handles Zustand store hydration and offline sync */}
        <AppInitializer>
          <PWARegistration />
          <AuthProvider>
              {children}
            <Toaster />
          </AuthProvider>
        </AppInitializer>
      </body>
    </html>
  );
}

