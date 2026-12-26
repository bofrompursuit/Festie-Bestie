import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ServiceWorker } from "@/components/ServiceWorker";

const inter = Inter({ subsets: ["latin"], weight: ["400", "600", "700", "900"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Festie Bestie",
  description: "Your ultimate festival companion: lineup, clash finder, squad map and chat.",
  icons: { icon: "/brand/favicon.png", apple: "/brand/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Festie", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#090b15", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
