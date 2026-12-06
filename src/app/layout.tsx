import type { Metadata, Viewport } from "next";
import { Noto_Sans_Arabic, Roboto } from "next/font/google";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";
import "./globals.css";

const roboto = Roboto({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
});

const arabic = Noto_Sans_Arabic({
  weight: ["400", "500", "700"],
  subsets: ["arabic"],
  variable: "--font-arabic",
});

export const metadata: Metadata = {
  title: "Galaxy Lodge Menu | Admin",
  description: "Admin panel for Galaxy Lodge Menu.",
};

/** Tells a phone to use its real width, so the layout can fit the screen. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

/**
 * Root layout in src/app.
 * Loads Roboto, the same family as the source admin, and applies it to every page.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={arabic.variable}>
      <body className={roboto.className}>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
