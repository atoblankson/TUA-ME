import type { Metadata } from "next";
import { Sora, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "KasaPay — Voice-first Solana wallet & safety vault",
  description: "Talk to your Solana wallet: check balances, screen scam links, and send SOL within on-chain Policy Vault limits.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sora.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full pastel-canvas font-sans text-ink selection:bg-pink-200/70 selection:text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
