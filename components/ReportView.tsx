"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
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
import {
  buildReportDrafts,
  buildReportEmail,
  isReportable,
  reportRequestBody,
} from "@/lib/report-email";
import { getReportStatus, sendReport, type ReportStatus } from "@/lib/report-status";
import { ChoiceButton } from "./ChoiceButton";
import { DraftBox } from "./DraftBox";

// The session does not change while this screen is open.
const subscribe = () => () => {};
const readSession = () => getBrowserSessionStore().load();
const readOnServer = () => undefined;

// Online state from the browser; the server render assumes online.
const subscribeOnline = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};
const readOnline = () => navigator.onLine;
const readOnlineOnServer = () => true;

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
  const reportable = isReportable(verdict.status);
  const online = useSyncExternalStore(subscribeOnline, readOnline, readOnlineOnServer);
  // One-tap sending shows only when the server says it is set up.
  const [status, setStatus] = useState<ReportStatus>("unknown");
  // A case saved on this screen (by Save or by Send): never save a second one.
  const savedHere = useRef(false);
  const [sentAndSaved, setSentAndSaved] = useState(false);

  useEffect(() => {
    if (!reportable) return;
    let active = true;
    void getReportStatus().then((answer) => {
      if (active) setStatus(answer);
    });
    return () => {
      active = false;
    };
  }, [reportable]);

  // "waiting": a neutral placeholder until the server answers (at most 5 s),
  // so the screen does not jump from one layout to the other.
  // "send": the Send button and preview; the other ways are folded away.
  // "plain": sending is not set up: copy, WhatsApp and email, as before.
  const mode: "waiting" | "send" | "plain" = !reportable
    ? "plain"
    : status === "available"
      ? "send"
      : status === "unknown" && online
        ? "waiting"
        : "plain";

  const calm = (
    <p className="rounded-lg border-2 border-amber bg-white p-3 text-lg font-semibold">
      {t("report.calm")}
    </p>
  );

  // <Drafts> stays at the same place in the tree in every mode, so a change
  // of mode never mounts it again (no second round of AI draft requests).
  return (
    <Shell>
      <h1 className="text-2xl font-bold">{t("report.title")}</h1>
      {mode === "waiting" ? (
        <p
          role="status"
          aria-busy="true"
          data-testid="send-waiting"
          className="flex min-h-14 items-center justify-center rounded-lg border border-line bg-white px-4 py-3 text-lg text-grey"
        >
          {t("report.loading")}
        </p>
      ) : mode === "send" ? (
        <SendReport
          session={session}
          verdict={verdict}
          alreadySaved={() => savedHere.current}
          onSaved={() => {
            savedHere.current = true;
            setSentAndSaved(true);
          }}
        >
          {calm}
        </SendReport>
      ) : (
        calm
      )}
      <details
        open={mode === "plain"}
        className={`group ${mode === "waiting" ? "hidden" : ""}`}
        data-testid="other-ways"
        data-mode={mode}
      >
        <summary
          className={`${
            mode === "send" ? "flex" : "hidden"
          } min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-lg border-2 border-teal bg-white px-4 py-3 text-lg font-bold text-teal [&::-webkit-details-marker]:hidden`}
        >
          {t("report.other_ways")}
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className="shrink-0 transition-transform group-open:rotate-180"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>
        <div className={`flex flex-col gap-5 ${mode === "send" ? "pt-5" : ""}`}>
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
          <Drafts
            session={session}
            verdict={verdict}
            alreadySaved={sentAndSaved}
            onSaved={() => {
              savedHere.current = true;
            }}
            showBack={mode === "plain"}
          />
        </div>
      </details>
      {mode === "send" && (
        <ButtonLink href="/result" secondary>
          {t("report.back_result")}
        </ButtonLink>
      )}
    </Shell>
  );
}

type SendState =
  | { phase: "idle" | "sending" | "busy" | "busy_all" | "failed" }
  | { phase: "sent"; to: "office" | "inbox"; authorityId: AuthorityId; saved: boolean };

/**
 * One-tap sending (top of the Report screen). The preview is built with the
 * same code the server uses to build the email, so it is exactly what is sent.
 */
function SendReport({
  session,
  verdict,
  alreadySaved,
  onSaved,
  children,
}: {
  session: CheckSession;
  verdict: Verdict;
  /** True when this report was already saved on this screen (Save to My Cases). */
  alreadySaved: () => boolean;
  onSaved: () => void;
  /** Shown under the button (and under the success panel), above the preview. */
  children: ReactNode;
}) {
  const { lang, t } = useI18n();
  const online = useSyncExternalStore(subscribeOnline, readOnline, readOnlineOnServer);
  const [state, setState] = useState<SendState>({ phase: "idle" });
  const busy = useRef(false);
  const panel = useRef<HTMLElement>(null);

  // The report goes to the first office on the route.
  const officeId = verdict.authorities[0].id;
  // Built with exactly the inputs the server uses (no typed name), so the
  // preview is the text that is sent. The Yoruba draft is shown, never sent.
  const preview = useMemo(() => {
    const input = {
      verdict,
      session: { demand: session.demand, date_iso: session.date_iso },
      authority: getAuthority(officeId),
    };
    return { email: buildReportEmail(input), yo: buildReportDrafts(input).yo };
  }, [verdict, session, officeId]);

  useEffect(() => {
    if (state.phase === "sent") panel.current?.focus();
  }, [state.phase]);

  const onSend = async () => {
    if (busy.current || !online) return;
    busy.current = true;
    setState({ phase: "sending" });
    const outcome = await sendReport(reportRequestBody(session, officeId));
    busy.current = false;
    if (outcome.kind !== "sent") {
      setState({ phase: outcome.kind });
      return;
    }
    const sentId =
      outcome.authority_id !== null && verdict.authorities.some((r) => r.id === outcome.authority_id)
        ? outcome.authority_id
        : officeId;
    // Save it in My Cases, with the same fields as the Save button, unless it
    // was saved on this screen already (then there is no second case).
    const sentOffice = getAuthority(sentId);
    const template = (l: Language) =>
      buildComplaint({ verdict, session, authority: sentOffice, lang: l });
    const saved =
      alreadySaved() ||
      saveCase({
        ...caseFieldsFromVerdict(verdict),
        authority_ids: caseAuthorityIds(verdict.authorities, sentId),
        demand_name: session.demand_name,
        amount_ngn: session.demand.amount_ngn,
        drafts: { en: template("en"), yo: template("yo") },
      }) !== null;
    if (saved) onSaved();
    setState({ phase: "sent", to: outcome.to, authorityId: sentId, saved });
  };

  if (state.phase === "sent") {
    const office = getAuthority(state.authorityId);
    const name = lang === "yo" ? office.name_yo : office.name_en;
    return (
      <>
        <section
          ref={panel}
          tabIndex={-1}
          role="status"
          data-testid="report-sent"
          className="flex flex-col gap-4 rounded-lg border-2 border-approved bg-[#ecfdf3] p-5"
        >
          <p className="flex items-center gap-3 text-2xl font-bold text-approved">
            <CheckIcon />
            {t("report.sent_title")}
          </p>
          <p className="text-lg">
            {state.to === "inbox"
              ? t("report.sent_inbox", { office: name })
              : t("report.sent_office", { office: name })}
          </p>
          <p className="text-lg font-semibold">
            {state.saved ? t("report.sent_saved") : t("report.save_failed")}
          </p>
          {state.saved && <ButtonLink href="/cases">{t("report.go_cases")}</ButtonLink>}
          <ButtonLink href="/check" secondary>
            {t("report.check_another")}
          </ButtonLink>
        </section>
        {children}
      </>
    );
  }

  const sending = state.phase === "sending";
  return (
    <>
      <section aria-label={t("report.send")} className="flex flex-col gap-3">
        <p className="text-lg font-semibold">{t("report.send_intro")}</p>
        <button
          type="button"
          onClick={onSend}
          disabled={!online || sending}
          data-testid="send-report"
          className="flex min-h-14 w-full items-center justify-center rounded-lg bg-teal px-4 py-3 text-xl font-bold text-white disabled:bg-grey"
        >
          {sending ? t("report.sending") : t("report.send")}
        </button>
        {!online ? (
          <p role="status" className="text-lg font-semibold">
            {t("report.send_offline")}
          </p>
        ) : state.phase === "busy" ? (
          <p role="alert" className="text-lg font-semibold text-prohibited">
            {t("report.send_busy")}
          </p>
        ) : state.phase === "busy_all" ? (
          <p role="alert" className="text-lg font-semibold text-prohibited">
            {t("report.send_busy_all")}
          </p>
        ) : state.phase === "failed" ? (
          <p role="alert" className="text-lg font-semibold text-prohibited">
            {t("report.send_failed")}
          </p>
        ) : null}
      </section>
      {children}
      <section aria-labelledby="preview-title" className="flex flex-col gap-3">
        <h2 id="preview-title" className="text-xl font-bold">
          {t("report.preview_title")}
        </h2>
        <div
          data-testid="report-preview"
          lang="en"
          className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4"
        >
          <p className="text-base font-bold break-words">{preview.email.subject}</p>
          <p className="text-base break-words whitespace-pre-wrap">{preview.email.text}</p>
        </div>
      </section>
      {lang === "yo" && (
        <section aria-labelledby="preview-yo-title" className="flex flex-col gap-3">
          <h2 id="preview-yo-title" className="text-xl font-bold">
            {t("report.preview_yo_title")}
          </h2>
          <div
            data-testid="report-preview-yo"
            lang="yo"
            className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4"
          >
            <p className="text-base font-bold break-words">{preview.yo.subject}</p>
            <p className="text-base break-words whitespace-pre-wrap">{preview.yo.body}</p>
          </div>
          <p className="text-base font-semibold text-amber">{t("report.yo_only_help")}</p>
        </section>
      )}
    </>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="36"
      height="36"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M7 12.5l3.5 3.5L17 9" />
    </svg>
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

function Drafts({
  session,
  verdict,
  alreadySaved = false,
  onSaved,
  showBack = true,
}: {
  session: CheckSession;
  verdict: Verdict;
  /** The report was sent and saved already: no second Save button. */
  alreadySaved?: boolean;
  /** Called when the Save button saved the case. */
  onSaved?: () => void;
  showBack?: boolean;
}) {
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
    if (result) onSaved?.();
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
      {saved === "saved" || alreadySaved ? (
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
      {showBack && (
        <ButtonLink href="/result" secondary>
          {t("report.back_result")}
        </ButtonLink>
      )}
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
