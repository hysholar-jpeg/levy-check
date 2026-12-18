"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { getBrowserSessionStore } from "@/lib/check-session";
import {
  evaluate,
  type Citation,
  type FlagCode,
  type Note,
  type Status,
  type Verdict,
} from "@/lib/engine";
import { REGISTER } from "@/lib/engine/data";
import type { Frequency } from "@/lib/engine/schema";
import { formatNaira } from "@/lib/format";
import { useI18n } from "@/lib/i18n/provider";
import { StatusIcon } from "./StatusIcon";

// The session does not change while this screen is open.
const subscribe = () => () => {};
const readSession = () => getBrowserSessionStore().load();
// On the server (and during hydration) the session is not known yet.
const readOnServer = () => undefined;

/** Colours and icons per BRIEF 4.3. Text and icon always go with the colour. */
const BANNER: Record<Status, string> = {
  APPROVED: "border-approved bg-approved text-white",
  APPROVED_RATE_UNKNOWN: "border-approved bg-white text-approved",
  AMOUNT_DIFFERS: "border-amber bg-amber text-white",
  PROHIBITED: "border-prohibited bg-prohibited text-white",
  NOT_ON_LIST: "border-[#3e4784] bg-[#3e4784] text-white", // blue grey
  UNSURE: "border-grey bg-grey text-white",
};

const REPORT_STATUSES: Status[] = ["AMOUNT_DIFFERS", "PROHIBITED", "NOT_ON_LIST"];
const PAY_STATUSES: Status[] = ["APPROVED", "APPROVED_RATE_UNKNOWN"];

/** Result screen (BRIEF 4.1 screen 4, 4.3). The verdict comes only from evaluate(). */
export function ResultView() {
  const { t } = useI18n();
  const session = useSyncExternalStore(subscribe, readSession, readOnServer);
  const verdict = useMemo(
    () => (session ? evaluate(session.demand, REGISTER) : null),
    [session],
  );

  if (session === undefined) {
    return <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6" />;
  }

  if (session === null || verdict === null) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-8">
        <h1 className="text-2xl font-bold">{t("result.none_title")}</h1>
        <p className="text-lg">{t("result.none_text")}</p>
        <ButtonLink href="/check">{t("result.start")}</ButtonLink>
      </main>
    );
  }

  return <Result verdict={verdict} source={session.demand.source} />;
}

function Result({ verdict, source }: { verdict: Verdict; source: string }) {
  const { t } = useI18n();
  const { status } = verdict;
  const date = verdict.register_last_checked ?? t("result.date_unknown");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">
      <section
        aria-labelledby="result-headline"
        className={`flex flex-col gap-2 rounded-lg border-2 p-4 ${BANNER[status]}`}
      >
        <p className="flex items-center gap-2 text-lg font-bold uppercase tracking-wide">
          <StatusIcon status={status} className="shrink-0" />
          {t(`status.${status}`)}
        </p>
        <h1 id="result-headline" className="text-2xl font-bold">
          {t(`headline.${status}`)}
        </h1>
        {status === "NOT_ON_LIST" && <p className="text-lg">{t("headline.NOT_ON_LIST_2")}</p>}
      </section>

      {status === "UNSURE" && <UnsureQuestions verdict={verdict} source={source} />}

      {(verdict.rule !== null || verdict.citations.length > 0) && <Why verdict={verdict} />}

      <GoodToKnow verdict={verdict} />

      {PAY_STATUSES.includes(status) && <HowToPay verdict={verdict} />}

      <Card title={t("result.todo")}>
        <ol className="flex list-decimal flex-col gap-2 pl-6 text-lg">
          {verdict.next_steps.map((s) => (
            <li key={s}>{t(`step.${s}`)}</li>
          ))}
        </ol>
      </Card>

      <div className="flex flex-col gap-3">
        {REPORT_STATUSES.includes(status) && (
          <ButtonLink href="/report">{t("result.report")}</ButtonLink>
        )}
        <ButtonLink href="/check" secondary>
          {t("result.check_another")}
        </ButtonLink>
      </div>

      <p className="border-t border-line pt-4 text-base text-grey">
        {t("result.disclaimer", { version: verdict.register_version, date })}
      </p>
    </main>
  );
}

function UnsureQuestions({ verdict, source }: { verdict: Verdict; source: string }) {
  const { t } = useI18n();
  const fromPick = source === "pick";
  return (
    <Card title={t("result.unsure_intro")}>
      <ul className="flex list-disc flex-col gap-2 pl-6 text-lg">
        {verdict.unsure_questions.map((q) => (
          <li key={q}>{t(`question.${q}`)}</li>
        ))}
      </ul>
      <ButtonLink href={fromPick ? "/check" : "/scan"}>
        {t(fromPick ? "result.answer_again" : "result.try_scan")}
      </ButtonLink>
    </Card>
  );
}

function Why({ verdict }: { verdict: Verdict }) {
  const { lang, t } = useI18n();
  const { rule } = verdict;
  const date = verdict.register_last_checked ?? t("result.date_unknown");

  return (
    <Card title={t("result.why")}>
      {rule && (
        <div className="flex flex-col gap-2">
          <p className="text-lg font-bold">
            {lang === "yo" ? rule.name_yo : rule.name_en}{" "}
            <span className="font-normal text-grey">({t("result.rule_id", { id: rule.id })})</span>
          </p>
          <p className="text-lg">{lang === "yo" ? rule.explain_yo : rule.explain_en}</p>
          {rule.type === "levy" && (
            <p className="text-lg">
              {rule.amount_ngn === null ? (
                t("result.list_amount_unknown")
              ) : (
                <>
                  {t("result.list_amount", {
                    amount: formatNaira(rule.amount_ngn),
                    frequency: t(`freq_text.${rule.frequency}`),
                  })}{" "}
                  {verdict.is_sample && <SampleBadge />}
                </>
              )}
            </p>
          )}
          {verdict.is_sample && <p className="text-base text-grey">{t("result.sample_title")}</p>}
        </div>
      )}

      {rule === null && verdict.citations.length > 0 && (
        <p className="text-lg">{t("result.sources_checked")}</p>
      )}
      <ul className="flex flex-col gap-3">
        {verdict.citations.map((c) => (
          <SourceItem key={`${c.rule_id}-${c.title}`} citation={c} />
        ))}
      </ul>

      <p className="text-base text-grey">
        {t("result.register", { version: verdict.register_version, date })}
      </p>
    </Card>
  );
}

function SourceItem({ citation }: { citation: Citation }) {
  const { t } = useI18n();
  return (
    <li className="flex flex-col gap-1 text-base">
      <span className="font-semibold">{t("result.source")}:</span>
      {citation.url ? (
        <a
          href={citation.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 items-center break-words text-teal underline"
        >
          {citation.title}
        </a>
      ) : (
        <span>{citation.title}</span>
      )}
      <span className="text-grey">
        {citation.date
          ? t("result.source_date", { date: citation.date })
          : t("result.source_date_none")}
      </span>
    </li>
  );
}

function GoodToKnow({ verdict }: { verdict: Verdict }) {
  const { t } = useI18n();
  if (verdict.flags.length === 0 && verdict.notes.length === 0) return null;
  const freq = (f: Frequency) => t(`freq_text.${f}`);

  const noteText = (n: Note): ReactNode => {
    switch (n.code) {
      case "ask_rate":
        return (
          <>
            {t("note.ask_rate", { amount: formatNaira(n.amount_ngn), frequency: freq(n.frequency) })}{" "}
            {verdict.is_sample && <SampleBadge />}
          </>
        );
      case "frequency_differs":
        return t("note.frequency_differs", {
          register_frequency: freq(n.register_frequency),
          demand_frequency: freq(n.demand_frequency),
        });
    }
  };

  return (
    <Card title={t("result.good_to_know")}>
      <ul className="flex list-disc flex-col gap-2 pl-6 text-lg">
        {verdict.notes.map((n) => (
          <li key={n.code}>{noteText(n)}</li>
        ))}
        {verdict.flags.map((f: FlagCode) => (
          <li key={f}>{t(`flag.${f}`)}</li>
        ))}
      </ul>
    </Card>
  );
}

function HowToPay({ verdict }: { verdict: Verdict }) {
  const { lang, t } = useI18n();
  const { rule } = verdict;
  if (rule === null || rule.type !== "levy") return null;
  return (
    <Card title={t("result.how_to_pay")}>
      <p className="text-lg">{lang === "yo" ? rule.how_to_pay_yo : rule.how_to_pay_en}</p>
    </Card>
  );
}

function SampleBadge() {
  const { t } = useI18n();
  return (
    <span
      title={t("result.sample_title")}
      className="inline-block rounded border-2 border-amber bg-amber-50 px-2 text-base font-bold tracking-wide text-amber"
    >
      {t("result.sample")}
    </span>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function ButtonLink({
  href,
  secondary = false,
  children,
}: {
  href: string;
  secondary?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`flex min-h-14 w-full items-center justify-center rounded-lg px-4 py-3 text-center text-lg font-bold ${
        secondary ? "border-2 border-teal bg-white text-teal" : "bg-teal text-white"
      }`}
    >
      {children}
    </Link>
  );
}
