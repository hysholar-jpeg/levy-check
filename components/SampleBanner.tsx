"use client";

import { useI18n } from "@/lib/i18n/provider";
import { WarningIcon } from "./HomeIcons";

/** "Sample data" banner (BRIEF 4.1, screen 1). Icon plus text, never colour alone. */
export function SampleBanner() {
  const { t } = useI18n();
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-2xl border-2 border-amber bg-amber-50 p-4 text-base text-navy"
    >
      <WarningIcon className="mt-0.5 h-6 w-6 shrink-0 text-amber" />
      <p>
        <strong className="font-bold uppercase tracking-wide text-amber">
          {t("banner.sample_label")}:
        </strong>{" "}
        {t("banner.sample_text")}
      </p>
    </div>
  );
}
