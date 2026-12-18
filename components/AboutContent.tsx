"use client";

import type { ReactNode } from "react";
import { REPORT_ERROR_EMAIL } from "@/lib/config";
import { REGISTER } from "@/lib/engine/data";
import { useI18n } from "@/lib/i18n/provider";
import { registerSources } from "@/lib/sources";
import { SampleBanner } from "./SampleBanner";

const SOURCES = registerSources(REGISTER);

/** About and trust (BRIEF 4.1 screen 7). */
export function AboutContent() {
  const { t } = useI18n();
  const date = REGISTER.last_checked ?? t("result.date_unknown");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">
      <h1 className="text-2xl font-bold text-navy">{t("about.title")}</h1>

      <Card title={t("about.is_title")}>
        <p>{t("about.is_text")}</p>
      </Card>

      <Card title={t("about.is_not_title")}>
        <p>{t("about.is_not_text")}</p>
      </Card>

      <Card title={t("about.how_title")}>
        <p>{t("about.how_rules")}</p>
        <p>{t("about.how_ai")}</p>
      </Card>

      <Card title={t("about.data_title")}>
        <ul className="flex list-disc flex-col gap-2 pl-6">
          <li>{t("about.data_server")}</li>
          <li>{t("about.data_photo")}</li>
          <li>{t("about.data_cases")}</li>
        </ul>
      </Card>

      <Card title={t("about.list_title")}>
        <p>{t("about.version", { version: REGISTER.version, date })}</p>
        <SampleBanner />
        <h3 className="text-lg font-bold">{t("about.sources_title")}</h3>
        <ul className="flex flex-col gap-3">
          {SOURCES.map((s) => (
            <li key={`${s.title}|${s.url}|${s.date}`} className="flex flex-col">
              {s.url ? (
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 font-semibold text-teal underline"
                >
                  {s.title}
                </a>
              ) : (
                <span className="font-semibold">{s.title}</span>
              )}
              <span className="text-grey">
                {s.date ? t("about.source_date", { date: s.date }) : t("about.source_no_date")}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title={t("about.error_title")}>
        <p>{t("about.error_text")}</p>
        {REPORT_ERROR_EMAIL ? (
          <a
            href={`mailto:${REPORT_ERROR_EMAIL}`}
            className="flex min-h-12 items-center font-semibold text-teal underline"
          >
            {t("about.error_email")}
          </a>
        ) : (
          <p className="font-semibold">{t("about.email_soon")}</p>
        )}
      </Card>
    </main>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4 text-base">
      <h2 className="text-xl font-bold text-navy">{title}</h2>
      {children}
    </section>
  );
}
