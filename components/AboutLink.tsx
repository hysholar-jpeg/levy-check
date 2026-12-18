"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";

/** Small link to the About and trust screen, shown under the home screen. */
export function AboutLink() {
  const { t } = useI18n();
  return (
    <footer className="mx-auto flex w-full max-w-xl justify-center px-4 pb-8">
      <Link
        href="/about"
        className="flex min-h-12 items-center px-4 text-lg font-semibold text-teal underline"
      >
        {t("about.link")}
      </Link>
    </footer>
  );
}
