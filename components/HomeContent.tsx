"use client";

import { useI18n } from "@/lib/i18n/provider";
import { SampleBanner } from "./SampleBanner";

/** Home screen, Phase 0 contents: name, tagline, sample-data banner. */
export function HomeContent() {
  const { t } = useI18n();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-bold text-navy">{t("app.name")}</h1>
        <p className="mt-2 text-xl text-navy">{t("app.tagline")}</p>
      </div>
      <SampleBanner />
    </main>
  );
}
