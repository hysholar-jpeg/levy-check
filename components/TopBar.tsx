"use client";

import Link from "next/link";
import { LANGUAGES } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";

/** Top bar on every screen: app name and the EN/YO toggle (BRIEF 4). */
export function TopBar() {
  const { lang, setLang, t } = useI18n();

  return (
    <header className="bg-navy text-white">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-2">
        <Link
          href="/"
          aria-label={t("nav.home")}
          className="flex min-h-12 items-center text-lg font-bold"
        >
          {t("app.name")}
        </Link>
        <div
          role="group"
          aria-label={t("lang.label")}
          className="flex rounded-lg border border-white/40 p-0.5"
        >
          {LANGUAGES.map((code) => {
            const active = code === lang;
            return (
              <button
                key={code}
                type="button"
                lang={code}
                aria-pressed={active}
                onClick={() => setLang(code)}
                className={`min-h-12 min-w-12 rounded-md px-3 text-base font-semibold ${
                  active ? "bg-white text-navy" : "text-white"
                }`}
              >
                {t(code === "en" ? "lang.en" : "lang.yo")}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
