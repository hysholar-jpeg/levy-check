"use client";

import Link from "next/link";
import { useSyncExternalStore, type ComponentType } from "react";
import { countCases, subscribeToCases } from "@/lib/case-count";
import { browserStorage } from "@/lib/cases";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";
import {
  CameraIcon,
  ChatIcon,
  ChevronIcon,
  ClipboardCheckIcon,
  FolderIcon,
  GlobeIcon,
  LockIcon,
  OfflineIcon,
  ReceiptArt,
  RuleCheckIcon,
  ScalesIcon,
  SendIcon,
  ShieldIcon,
} from "./HomeIcons";
import { SampleBanner } from "./SampleBanner";

// Saved-case count from localStorage. The server always renders 0 (no badge),
// so the first browser render matches and hydration has no mismatch.
const subscribe = (onChange: () => void) => subscribeToCases(window, onChange);
const readCount = () => countCases(browserStorage());
const readCountOnServer = () => 0;

type Item = { key: MessageKey; Icon: ComponentType<{ className?: string }> };

const STEPS: Item[] = [
  { key: "home.how_1", Icon: ChatIcon },
  { key: "home.how_2", Icon: RuleCheckIcon },
  { key: "home.how_3", Icon: SendIcon },
];

const TRUST: Item[] = [
  { key: "home.trust_rules", Icon: ScalesIcon },
  { key: "home.trust_private", Icon: LockIcon },
  { key: "home.trust_offline", Icon: OfflineIcon },
  { key: "home.trust_lang", Icon: GlobeIcon },
];

/** Home screen (BRIEF 4.1 screen 1): name, tagline, two main actions, My Cases, sample banner. */
export function HomeContent() {
  const { t } = useI18n();
  const caseCount = useSyncExternalStore(subscribe, readCount, readCountOnServer);

  return (
    <main className="flex w-full flex-1 flex-col">
      <section className="hero-band bg-navy text-white">
        <div className="mx-auto max-w-xl px-4 pb-16 pt-6 sm:pb-20 sm:pt-10">
          <div className="flex items-start justify-between gap-3">
            <h1>
              <span className="sr-only">{t("app.name")} </span>
              <span className="mt-1 block text-3xl font-extrabold leading-tight text-balance min-[360px]:text-4xl sm:text-5xl">
                {t("app.tagline")}
              </span>
            </h1>
            <ReceiptArt className="mt-1 w-20 shrink-0 min-[360px]:w-24 sm:w-32" />
          </div>
          <p className="mt-4 text-lg leading-relaxed text-pretty text-white/90">{t("home.intro")}</p>
        </div>
      </section>

      <div className="mx-auto -mt-10 w-full max-w-xl px-4">
        <div className="home-card flex flex-col gap-3 rounded-2xl border border-line bg-white p-3">
          <Link
            href="/check"
            className="home-press flex min-h-18 items-center gap-3 rounded-xl bg-teal px-3 py-3 text-white sm:px-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15">
              <ClipboardCheckIcon className="h-7 w-7" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xl font-bold leading-tight">{t("home.check")}</span>
              <span className="text-base">{t("home.check_hint")}</span>
            </span>
            <ChevronIcon className="hidden h-6 w-6 shrink-0 min-[360px]:block" />
          </Link>
          <Link
            href="/scan"
            className="flex min-h-18 items-center gap-3 rounded-xl border-2 border-teal bg-white px-3 py-3 text-teal sm:px-4 hover:bg-page active:bg-line"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal/10">
              <CameraIcon className="h-7 w-7" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-lg font-bold leading-tight sm:text-xl">{t("home.scan")}</span>
              <span className="hidden text-base text-grey sm:block">{t("home.scan_hint")}</span>
            </span>
            <ChevronIcon className="hidden h-6 w-6 shrink-0 min-[360px]:block" />
          </Link>
          <Link
            href="/cases"
            className="flex min-h-12 items-center justify-center gap-2 self-center rounded-lg px-4 text-lg font-semibold text-teal hover:bg-page"
          >
            <FolderIcon className="h-6 w-6 shrink-0" />
            <span className="underline underline-offset-4">{t("home.cases")}</span>
            {caseCount > 0 && (
              <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-teal px-2 text-base font-bold text-white">
                {caseCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 pb-4 pt-8">
        {/* Kept near the top so nobody misses that the amounts are samples. */}
        <SampleBanner />
        <section aria-labelledby="how-title">
          <h2 id="how-title" className="text-2xl font-bold">
            {t("home.how_title")}
          </h2>
          <ol className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
            {STEPS.map(({ key, Icon }, i) => (
              <li key={key} className="flex items-center gap-4 p-4">
                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal/10 text-teal">
                  <Icon className="h-7 w-7" />
                  <span
                    aria-hidden="true"
                    className="absolute -left-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-navy text-base font-bold leading-none text-white"
                  >
                    {i + 1}
                  </span>
                </span>
                <p className="text-lg leading-snug text-pretty">{t(key)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="trust-title">
          <h2 id="trust-title" className="text-2xl font-bold">
            {t("home.trust_title")}
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 rounded-2xl border border-line bg-white p-4">
            {TRUST.map(({ key, Icon }) => (
              <li key={key} className="flex items-start gap-2">
                <Icon className="h-7 w-7 shrink-0 text-teal" />
                <span className="text-base font-semibold leading-snug text-pretty">{t(key)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="safety-title"
          className="relative flex gap-3 overflow-hidden rounded-2xl border border-line bg-white p-4 pl-5"
        >
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-amber" />
          <ShieldIcon className="h-7 w-7 shrink-0 text-amber" />
          <div>
            <h2 id="safety-title" className="text-lg font-bold">
              {t("home.safety_title")}
            </h2>
            <p className="mt-1 text-base">{t("home.safety_text")}</p>
          </div>
        </section>

      </div>
    </main>
  );
}
