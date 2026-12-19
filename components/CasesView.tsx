"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  CASES_KEY,
  browserStorage,
  deleteCase,
  listCases,
  updateCase,
  type Case,
} from "@/lib/cases";
import { useI18n } from "@/lib/i18n/provider";
import { escalationForCase, firstComplaintDate } from "@/lib/report";
import { DraftBox } from "./DraftBox";

// A small store over localStorage so every change re-renders the list.
const listeners = new Set<() => void>();
let cache: { raw: string | null; cases: Case[] } | null = null;

function readRaw(): string | null {
  try {
    return browserStorage()?.getItem(CASES_KEY) ?? null;
  } catch {
    return null;
  }
}
function readCases(): Case[] {
  const raw = readRaw();
  if (cache && cache.raw === raw) return cache.cases;
  cache = { raw, cases: listCases() };
  return cache.cases;
}
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}
const notify = () => listeners.forEach((fn) => fn());
const readOnServer = () => null;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** My Cases (BRIEF 4.1 screen 6). Stored only on this phone. */
export function CasesView() {
  const { t } = useI18n();
  const cases = useSyncExternalStore(subscribe, readCases, readOnServer);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">
      <h1 className="text-2xl font-bold">{t("cases.title")}</h1>
      <p className="text-lg">{t("cases.local")}</p>
      {cases !== null && cases.length === 0 && (
        <>
          <p className="text-lg font-semibold">{t("cases.empty")}</p>
          <Link
            href="/check"
            className="flex min-h-14 w-full items-center justify-center rounded-lg bg-teal px-4 py-3 text-center text-lg font-bold text-white"
          >
            {t("cases.start")}
          </Link>
        </>
      )}
      {cases !== null && cases.length > 0 && (
        <ul className="flex flex-col gap-4">
          {cases.map((c) => (
            <CaseItem key={c.id} saved={c} />
          ))}
        </ul>
      )}
    </main>
  );
}

function CaseItem({ saved }: { saved: Case }) {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const ruleName = lang === "yo" ? saved.rule_name_yo : saved.rule_name_en;
  const name = saved.demand_name ?? ruleName ?? t("cases.unnamed");
  const savedOn = firstComplaintDate(saved);

  const escalation = useMemo(
    () =>
      saved.escalated_at === null
        ? null
        : { en: escalationForCase(saved, "en"), yo: escalationForCase(saved, "yo") },
    [saved],
  );

  const onEscalate = () => {
    updateCase(saved.id, { escalated_at: new Date().toISOString() });
    notify();
  };
  const onDelete = () => {
    deleteCase(saved.id);
    notify();
  };
  const onFollowUp = (value: string) => {
    if (!DATE.test(value)) return;
    updateCase(saved.id, { follow_up_date: value });
    notify();
  };

  const button =
    "flex min-h-12 w-full items-center justify-center rounded-lg px-4 text-lg font-bold";

  return (
    <li data-case={saved.id} className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
      <p className="text-base text-grey">{t("cases.saved_on", { date: savedOn })}</p>
      <p className="text-lg font-bold">{t(`status.${saved.status}`)}</p>
      <p className="text-lg break-words">{name}</p>
      {saved.report_ref ? (
        <p className="text-lg font-semibold" data-testid="case-ref">
          {t("cases.ref", { ref: saved.report_ref })}
        </p>
      ) : null}
      <label className="flex flex-col gap-1 text-base font-semibold">
        {t("cases.follow_up")}
        <input
          type="date"
          value={saved.follow_up_date}
          onChange={(e) => onFollowUp(e.target.value)}
          className="min-h-12 rounded-lg border-2 border-line bg-white px-3 text-lg font-normal"
        />
      </label>

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`${button} border-2 border-teal bg-white text-teal`}
      >
        {open ? t("cases.hide") : t("cases.view")}
      </button>
      {open && (
        <div className="flex flex-col gap-3">
          <DraftBox label={t("report.draft_en")} lang="en" draft={saved.drafts.en} showEmail={false} />
          <DraftBox
            label={t("report.draft_yo")}
            lang="yo"
            draft={saved.drafts.yo}
            note={t("report.yo_check")}
            showEmail={false}
          />
        </div>
      )}

      {escalation === null ? (
        <button type="button" onClick={onEscalate} className={`${button} bg-teal text-white`}>
          {t("cases.escalate")}
        </button>
      ) : (
        <div className="flex flex-col gap-3" data-testid="escalation">
          <h2 className="text-xl font-bold">{t("cases.escalation_title")}</h2>
          {saved.escalated_at && (
            <p className="text-base text-grey">
              {t("cases.escalated_on", { date: firstComplaintDate({ created_at: saved.escalated_at }) })}
            </p>
          )}
          <DraftBox label={t("report.draft_en")} lang="en" draft={escalation.en} showEmail={false} />
          <DraftBox
            label={t("report.draft_yo")}
            lang="yo"
            draft={escalation.yo}
            note={t("report.yo_check")}
            showEmail={false}
          />
        </div>
      )}

      {confirming ? (
        <div className="flex flex-col gap-2 rounded-lg border-2 border-prohibited p-3">
          <p className="text-lg font-semibold">{t("cases.delete_confirm")}</p>
          <button type="button" onClick={onDelete} className={`${button} bg-prohibited text-white`}>
            {t("cases.delete_yes")}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className={`${button} border-2 border-teal bg-white text-teal`}
          >
            {t("cases.delete_no")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`${button} border-2 border-prohibited bg-white text-prohibited`}
        >
          {t("cases.delete")}
        </button>
      )}
    </li>
  );
}
