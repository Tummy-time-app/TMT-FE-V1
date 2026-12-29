import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { CartProvider } from "@/lib/CartContext";
import { ProfileProvider } from "@/lib/ProfileContext";
import { StoreProvider } from "@/store/provider";
import { BagSync } from "@/components/cart/BagSync";
import { MiniCartBar } from "@/components/cart/MiniCartBar";
import { ToastProvider } from "@/components/ds/Toast";
import { CommandPalette } from "@/components/search/CommandPalette";
import { SmoothScroll } from "@/components/shell/SmoothScroll";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
});
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: { default: "TummyTime - Everything you need", template: "%s - TummyTime" },
  description: "Order food from restaurants, shops, and local markets, delivered fast or ready for easy pickup.",
};

export const viewport: Viewport = {
  themeColor: "#f5efe4",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} ${instrument.variable}`}
      >
        <SmoothScroll />
        <StoreProvider>
          <AuthProvider>
            <ProfileProvider>
              <CartProvider>
                <ToastProvider>
                  {children}
                  <BagSync />
                  <MiniCartBar />
                  <CommandPalette />
                </ToastProvider>
              </CartProvider>
            </ProfileProvider>
          </AuthProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
