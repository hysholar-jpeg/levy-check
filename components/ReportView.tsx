"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { getAiStatus } from "@/lib/ai-status";
import { caseFieldsFromVerdict, saveCase, type DraftText } from "@/lib/cases";
import { getBrowserSessionStore, type CheckSession } from "@/lib/check-session";
import { buildComplaint } from "@/lib/complaint";
import { evaluate, type AuthorityId, type Route, type Verdict } from "@/lib/engine";
import { REGISTER, getAuthority } from "@/lib/engine/data";
import type { Language } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";
import {
  caseAuthorityIds,
  chooseDraftOffice,
  complaintRequestBody,
  officeEmail,
  parseDraft,
} from "@/lib/report";
import { ChoiceButton } from "./ChoiceButton";
import { DraftBox } from "./DraftBox";

// The session does not change while this screen is open.
const subscribe = () => () => {};
const readSession = () => getBrowserSessionStore().load();
const readOnServer = () => undefined;

const CONTACT_KEYS = ["website", "phone", "email", "address", "portal"] as const;
const DRAFT_LANGS: Language[] = ["en", "yo"];

/** Report screen (BRIEF 4.1 screen 5, 5.4, 7 A2). Offices come only from the verdict. */
export function ReportView() {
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
      <Shell>
        <h1 className="text-2xl font-bold">{t("report.none_title")}</h1>
        <p className="text-lg">{t("report.none_text")}</p>
        <ButtonLink href="/check">{t("report.start")}</ButtonLink>
      </Shell>
    );
  }

  if (verdict.authorities.length === 0) {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">{t("report.nothing_title")}</h1>
        <p className="text-lg">{t("report.nothing_text")}</p>
        <ButtonLink href="/result">{t("report.back_result")}</ButtonLink>
      </Shell>
    );
  }

  return <Report session={session} verdict={verdict} />;
}

function Report({ session, verdict }: { session: CheckSession; verdict: Verdict }) {
  const { t } = useI18n();
  return (
    <Shell>
      <h1 className="text-2xl font-bold">{t("report.title")}</h1>
      <p className="rounded-lg border-2 border-amber bg-white p-3 text-lg font-semibold">
        {t("report.calm")}
      </p>
      <section aria-labelledby="offices-title" className="flex flex-col gap-3">
        <h2 id="offices-title" className="text-xl font-bold">
          {t("report.offices_title")}
        </h2>
        <ol className="flex flex-col gap-3" data-testid="offices">
          {verdict.authorities.map((route, index) => (
            <Office key={route.id} route={route} index={index} />
          ))}
        </ol>
      </section>
      <Drafts session={session} verdict={verdict} />
    </Shell>
  );
}

function Office({ route, index }: { route: Route; index: number }) {
  const { lang, t } = useI18n();
  const office = getAuthority(route.id);
  const contacts = CONTACT_KEYS.map((key) => ({ key, detail: office.contacts[key] })).filter(
    (c) => c.detail.value !== null,
  );
  const note = lang === "yo" ? office.note_yo : office.note_en;

  return (
    <li
      data-authority={route.id}
      className="flex flex-col gap-2 rounded-lg border border-line bg-white p-4"
    >
      <p className="text-lg font-bold">
        {index + 1}. {lang === "yo" ? office.name_yo : office.name_en}
      </p>
      {route.condition && (
        <p className="text-base font-semibold text-teal">{t(`report.cond.${route.condition}`)}</p>
      )}
      <p className="text-base">
        {t("report.handles", { text: lang === "yo" ? office.handles_yo : office.handles_en })}
      </p>
      {contacts.length === 0 ? (
        <p className="text-base">{t("report.no_contacts")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {contacts.map(({ key, detail }) => (
            <li key={key} className="flex flex-col text-base">
              <span>
                <span className="font-semibold">{t(`report.contact.${key}`)}:</span>{" "}
                <span className="break-words">{detail.value}</span>
              </span>
              {detail.verify && <span className="text-amber">{t("report.please_check")}</span>}
              {detail.source && (
                <span className="text-grey">{t("report.contact_source", { source: detail.source })}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {note && <p className="text-base text-grey">{note}</p>}
    </li>
  );
}

type AiDrafts = Partial<Record<string, DraftText>>;

function Drafts({ session, verdict }: { session: CheckSession; verdict: Verdict }) {
  const { lang, t } = useI18n();
  const [chosen, setChosen] = useState<AuthorityId | null>(null);
  const [aiDrafts, setAiDrafts] = useState<AiDrafts>({});
  const [saved, setSaved] = useState<"idle" | "saved" | "failed">("idle");
  const officeId = chooseDraftOffice(verdict.authorities, chosen) ?? verdict.authorities[0].id;
  const office = getAuthority(officeId);

  // Template drafts first: they work with AI disabled.
  const templates = useMemo(() => {
    const make = (l: Language) => buildComplaint({ verdict, session, authority: office, lang: l });
    return { en: make("en"), yo: make("yo") };
  }, [verdict, session, office]);

  // Then try the AI draft for each language; on any failure keep the template.
  useEffect(() => {
    const controller = new AbortController();
    // Skip the AI calls entirely when AI is switched off on the server.
    void getAiStatus().then((available) => {
      if (!available || controller.signal.aborted) return;
      for (const l of DRAFT_LANGS) {
        const key = `${officeId}:${l}`;
        fetch("/api/complaint", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(complaintRequestBody(verdict, session, officeId, l)),
          signal: controller.signal,
        })
          .then(async (res) => (res.ok ? parseDraft(await res.json()) : null))
          .then((draft) => {
            if (draft) setAiDrafts((prev) => ({ ...prev, [key]: draft }));
          })
          .catch(() => {
            // Keep the template.
          });
      }
    });
    return () => controller.abort();
  }, [officeId, verdict, session]);

  const pick = (l: Language) => {
    const ai = aiDrafts[`${officeId}:${l}`];
    return { draft: ai ?? templates[l], ai: ai !== undefined };
  };
  const en = pick("en");
  const yo = pick("yo");
  const email = officeEmail(office);

  const onSave = () => {
    const result = saveCase({
      ...caseFieldsFromVerdict(verdict),
      authority_ids: caseAuthorityIds(verdict.authorities, officeId),
      demand_name: session.demand_name,
      amount_ngn: session.demand.amount_ngn,
      drafts: { en: en.draft, yo: yo.draft },
    });
    setSaved(result ? "saved" : "failed");
  };

  return (
    <section aria-labelledby="draft-title" className="flex flex-col gap-3">
      <h2 id="draft-title" className="text-xl font-bold">
        {t("report.draft_title")}
      </h2>
      {verdict.authorities.length > 1 && (
        <div role="group" aria-labelledby="draft-to" className="flex flex-col gap-2">
          <p id="draft-to" className="text-lg font-semibold">
            {t("report.draft_to")}
          </p>
          {verdict.authorities.map((route) => {
            const a = getAuthority(route.id);
            return (
              <ChoiceButton
                key={route.id}
                selected={route.id === officeId}
                onClick={() => {
                  setChosen(route.id);
                  setSaved("idle");
                }}
              >
                {lang === "yo" ? a.name_yo : a.name_en}
              </ChoiceButton>
            );
          })}
        </div>
      )}
      <p className="text-base">{t("report.fill_in")}</p>
      <DraftBox
        testId="draft-en"
        label={`${t("report.draft_en")} · ${t(en.ai ? "report.from_ai" : "report.from_template")}`}
        lang="en"
        draft={en.draft}
        email={email}
      />
      <DraftBox
        testId="draft-yo"
        label={`${t("report.draft_yo")} · ${t(yo.ai ? "report.from_ai" : "report.from_template")}`}
        lang="yo"
        draft={yo.draft}
        note={t("report.yo_check")}
        email={email}
      />
      {saved === "saved" ? (
        <div className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
          <p role="status" className="text-lg font-semibold">
            {t("report.saved")}
          </p>
          <ButtonLink href="/cases">{t("report.go_cases")}</ButtonLink>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={onSave}
            className="flex min-h-14 w-full items-center justify-center rounded-lg bg-teal px-4 py-3 text-lg font-bold text-white"
          >
            {t("report.save")}
          </button>
          {saved === "failed" && (
            <p role="status" className="text-lg">
              {t("report.save_failed")}
            </p>
          )}
        </>
      )}
      <ButtonLink href="/result" secondary>
        {t("report.back_result")}
      </ButtonLink>
    </section>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">{children}</main>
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
