import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { SessionProvider } from "@/context/SessionContext";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: {
    default: "Twiggy Genie",
    template: "%s · Twiggy Genie",
  },
  description:
    "Twiggy Genie is a premium food-ordering atelier with diet-aware menus, a live cart, and a conversational Genie connected to the Twiggy Commerce API.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${outfit.variable} ${fraunces.variable} min-h-screen bg-ivory font-sans text-ink antialiased`}>
        <SessionProvider>
          <Header />
          <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-10 sm:px-6">{children}</main>
          <Footer />
        </SessionProvider>
      </body>
    </html>
  );
}
