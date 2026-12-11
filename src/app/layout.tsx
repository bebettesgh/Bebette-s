import type { Metadata } from "next";
import { Inter, Rubik } from "next/font/google";
import { CartProvider } from "@/components/CartProvider";
import "./globals.css";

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
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${rubik.variable} ${inter.variable}`}>
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
