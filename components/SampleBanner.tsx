"use client";

import { useI18n } from "@/lib/i18n/provider";

/** "Sample data" banner (BRIEF 4.1, screen 1). Icon plus text, never colour alone. */
export function SampleBanner() {
  const { t } = useI18n();
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-amber bg-amber-50 p-4 text-base text-navy"
    >
      <span aria-hidden="true" className="text-xl leading-6 text-amber">
        ⚠
      </span>
      <p>
        <strong className="font-bold uppercase tracking-wide text-amber">
          {t("banner.sample_label")}:
        </strong>{" "}
        {t("banner.sample_text")}
      </p>
    </div>
  );
}
