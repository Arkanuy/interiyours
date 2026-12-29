import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans,
  Montserrat,
  Dancing_Script,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import { ConfirmProvider } from "@/components/ui/ConfirmDialog";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

const dancingScript = Dancing_Script({
  subsets: ["latin"],
  variable: "--font-dancing-script",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Interiyours Studio ERP — Operasional, Produksi & Keuangan",
  description:
    "Sistem manajemen operasional, BOM poin, STP Lini 1 & Lini 2, packing, dan keuangan workshop Interiyours.",
};

export const viewport: Viewport = {
  themeColor: "#172B2E",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${montserrat.variable} ${dancingScript.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-canvas font-sans text-text-primary antialiased">
        <ConfirmProvider>{children}</ConfirmProvider>
      </body>
    </html>
  );
}
