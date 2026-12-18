import type { Metadata, Viewport } from "next";
import { Baloo_2, Nunito_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store-context";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { allowSearchEngines } from "@/lib/search";

const display = Baloo_2({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-display" });
const body = Nunito_Sans({ subsets: ["latin"], weight: ["400", "600", "800"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Handed Local · Handmade, handed over",
  description:
    "Find handmade makers near you, then pick it up on their porch or have it dropped at your door. No shipping fees.",
  robots: allowSearchEngines ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <StoreProvider>
          <Header />
          <main>{children}</main>
          <Footer />
        </StoreProvider>
      </body>
    </html>
  );
}
