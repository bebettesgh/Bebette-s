import type { Metadata } from "next";
import { Chewy, Inter, Rubik } from "next/font/google";
import "./globals.css";

const chewy = Chewy({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-chewy",
});

const rubik = Rubik({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-rubik",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Bebette's — Accra Kitchen & Taste Atlas",
  description:
    "Order prepared meals, build-your-own breakfast, bulk pre-orders, track your order, and book Taste Atlas culinary experiences.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${chewy.variable} ${rubik.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
