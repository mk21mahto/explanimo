import type { Metadata } from "next";
import { DM_Sans, Hanken_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { StudioProvider } from "@/lib/studio";
import "./globals.css";

const body = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const display = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const metadata: Metadata = {
  title: "Explanimo",
  description: "Turn an idea into a narrated explainer video.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <StudioProvider>{children}</StudioProvider>
      </body>
    </html>
  );
}
