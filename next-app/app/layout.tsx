import type { Metadata, Viewport } from "next"
import {
  DM_Sans,
  JetBrains_Mono,
  Newsreader,
  Spectral,
} from "next/font/google"
import "./globals.css"
import { RouteTransition } from "@/components/route-transition"
import { ScrollHint } from "@/components/scroll-hint"

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-sans",
  // Wait briefly for the real font instead of flashing a fallback first.
  display: "block",
})

const spectral = Spectral({
  subsets: ["latin"],
  weight: ["200", "300", "400"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
})

// Display serif for headings. Body and UI text use DM Sans (--font-sans).
const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "block",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Precision Pain Centre | Multidisciplinary Specialist Clinic",
  description:
    "Evidence-based pain management delivered by a team of specialists across Brampton and Hamilton. Covered by OHIP when referred by your family physician.",
  keywords: [
    "pain clinic",
    "chronic pain",
    "OHIP",
    "Brampton",
    "Hamilton",
    "pain management",
    "multidisciplinary",
  ],
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${spectral.variable} ${jetbrainsMono.variable} ${newsreader.variable}`}
    >
      <body className="antialiased">
        <RouteTransition />
        {children}
        <ScrollHint />
      </body>
    </html>
  )
}
