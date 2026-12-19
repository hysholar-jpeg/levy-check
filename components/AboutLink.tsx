"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";
import { InfoIcon } from "./HomeIcons";

/** Small link to the About and trust screen, shown under the home screen. */
export function AboutLink() {
  const { t } = useI18n();
  return (
    <footer className="mx-auto flex w-full max-w-xl justify-center px-4 pb-10 pt-2">
      <Link
        href="/about"
        className="flex min-h-12 items-center gap-2 rounded-lg px-4 text-lg font-semibold text-teal hover:bg-white"
      >
        <InfoIcon className="h-6 w-6 shrink-0" />
        <span className="underline underline-offset-4">{t("about.link")}</span>
      </Link>
    </footer>
  );
}
