import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import { brand, brandName } from "@/lib/brand";
import { CartProvider } from "@/components/CartProvider";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MobileBar } from "@/components/MobileBar";
import { shopifyEnabled } from "@/lib/shopify";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", weight: ["600", "700", "800"] });
const body = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: { default: `${brandName} · Pokémon & One Piece cards UK`, template: `%s · ${brandName}` },
  description: "UK trading card shop: Pokémon and One Piece singles, graded slabs and sealed product, priced against the live market.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const colors = {
    "--primary": brand.colors.primary,
    "--primary-dark": brand.colors.primaryDark,
    "--highlight": brand.colors.highlight,
  } as React.CSSProperties;
  return (
    <html lang="en-GB" className={`${display.variable} ${body.variable}`} style={colors}>
      <body className="min-h-dvh antialiased">
        <CartProvider>
          {!shopifyEnabled && (
            <div className="bg-ink py-2 text-center text-xs font-semibold text-white">
              Preview build · sample stock until Shopify is connected · <a href="/brand" className="underline">Brand checklist</a>
            </div>
          )}
          <Header />
          <main>{children}</main>
          <Footer />
          <MobileBar />
        </CartProvider>
      </body>
    </html>
  );
}
