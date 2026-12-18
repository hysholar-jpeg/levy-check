import type { Metadata, Viewport } from "next";
import { TopBar } from "@/components/TopBar";
import { LanguageProvider } from "@/lib/i18n/provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Levy Check",
  description: "Know before you pay.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0E2238",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <LanguageProvider>
          <TopBar />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
