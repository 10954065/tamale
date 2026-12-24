import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_ABBREVIATION, DEFAULT_TOURNAMENT_NAME } from "@/lib/branding/constants";
import "./globals.css";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const siteName = process.env.NEXT_PUBLIC_SITE_NAME ?? DEFAULT_TOURNAMENT_NAME;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: {
    default: siteName,
    template: `%s · ${process.env.NEXT_PUBLIC_SITE_ABBREVIATION ?? DEFAULT_ABBREVIATION}`,
  },
  description:
    "Official website, registration, accreditation and competition centre of the Northern Ghana Handball Tournament.",
  applicationName: siteName,
  openGraph: {
    type: "website",
    siteName,
    locale: "en_GH",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#103629",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GH" className={`${barlow.variable} ${barlowCondensed.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
