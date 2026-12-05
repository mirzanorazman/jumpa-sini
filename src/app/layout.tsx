import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { THEME_COLORS, themeScript } from "@/lib/theme";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: ["800"] });
const sans = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: "variable" });

export const metadata: Metadata = {
  title: "Jumpa Sini",
  description: "Where should we eat? Fair meeting spots for the group chat.",
  robots: { index: false, follow: false },
  appleWebApp: { title: "Jumpa Sini", capable: true, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Stops iOS Safari auto-zooming into inputs under 16px (e.g. Google's place search, whose font we can't set).
  // iOS still allows pinch-zoom with this set.
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript() }} />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-ink">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
