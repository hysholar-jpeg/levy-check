"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";
import { SampleBanner } from "./SampleBanner";

/** Home screen (BRIEF 4.1 screen 1): name, tagline, two main actions, My Cases, sample banner. */
export function HomeContent() {
  const { t } = useI18n();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-bold text-navy">{t("app.name")}</h1>
        <p className="mt-2 text-xl text-navy">{t("app.tagline")}</p>
      </div>
      <div className="flex flex-col gap-4">
        <Link
          href="/check"
          className="flex min-h-16 items-center justify-center rounded-lg bg-teal px-4 py-4 text-center text-xl font-bold text-white"
        >
          {t("home.check")}
        </Link>
        <Link
          href="/scan"
          className="flex min-h-16 items-center justify-center rounded-lg border-2 border-teal bg-white px-4 py-4 text-center text-xl font-bold text-teal"
        >
          {t("home.scan")}
        </Link>
        <Link
          href="/cases"
          className="flex min-h-12 items-center justify-center self-center px-4 text-lg font-semibold text-teal underline"
        >
          {t("home.cases")}
        </Link>
      </div>
      <SampleBanner />
    </main>
  );
}
