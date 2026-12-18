import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ServiceWorker } from "@/components/ServiceWorker";
import { TopBar } from "@/components/TopBar";
import { translate } from "@/lib/i18n";
import { LanguageProvider } from "@/lib/i18n/provider";
import "./globals.css";

// The server does not know the saved language, so link previews show both.
export const metadata: Metadata = {
  title: translate("en", "app.name"),
  description: `${translate("en", "app.tagline")} ${translate("yo", "app.tagline")}`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0E2238",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <LanguageProvider>
          <TopBar />
          {children}
        </LanguageProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
