import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "GBC Analytics Dashboard",
  description: "Мини-дашборд заказов RetailCRM + Supabase",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className={`${inter.className} bg-slate-900 text-white antialiased`}>{children}</body>
    </html>
  );
}
