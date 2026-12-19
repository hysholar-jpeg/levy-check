"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { getAiStatus } from "@/lib/ai-status";
import { caseFieldsFromVerdict, listCases, saveCase, updateCase, type DraftText } from "@/lib/cases";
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
  reportOfficeId,
  reportRequestBody,
} from "@/lib/report-email";
import { getReportStatus, sendReport, type ReportStatus } from "@/lib/report-status";
import { getBrowserSentStore, makeSentReceipt } from "@/lib/sent-receipt";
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

  // Keyed by the check: a new check gets a fresh screen, so a case saved for
  // an earlier check is never reused (Next keeps hidden pages alive).
  return <Report key={session.created_at} session={session} verdict={verdict} />;
}

function Report({ session, verdict }: { session: CheckSession; verdict: Verdict }) {
  const { t } = useI18n();
  const reportable = isReportable(verdict.status);
  const online = useSyncExternalStore(subscribeOnline, readOnline, readOnlineOnServer);
  // One-tap sending shows only when the server says it is set up.
  const [status, setStatus] = useState<ReportStatus>("unknown");
  // The id of a case saved on this screen by Save: Send adds the reference
  // number to it instead of saving a second case.
  const savedHere = useRef<string | null>(null);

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
          savedCaseId={() => savedHere.current}
          onSent={() => {
            // A later send from this screen is a new report with its own case.
            savedHere.current = null;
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
            onSaved={(id) => {
              savedHere.current = id;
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

type SendPhase = "idle" | "sending" | "busy" | "busy_all" | "failed";

/**
 * One-tap sending (top of the Report screen). The preview is built with the
 * same code the server uses to build the email, so it is exactly what is sent
 * (the server adds only the reference number). When the report is sent, the
 * case is saved in My Cases and the confirmation page /report/sent opens.
 */
function SendReport({
  session,
  verdict,
  savedCaseId,
  onSent,
  children,
}: {
  session: CheckSession;
  verdict: Verdict;
  /** The case already saved on this screen with Save to My Cases, or null. */
  savedCaseId: () => string | null;
  /** Called once the report is sent and saved. */
  onSent: () => void;
  /** Shown under the button, above the preview. */
  children: ReactNode;
}) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, readOnline, readOnlineOnServer);
  const [phase, setPhase] = useState<SendPhase>("idle");
  const busy = useRef(false);

  // Next.js keeps this screen hidden in memory after it opens /report/sent
  // (React Activity). The button stays on "Sending…" until the screen is
  // hidden, so it cannot be tapped twice; then it is reset, so the screen is
  // ready if it is opened again.
  const shown = useRef(false);
  const resetOnHide = useRef(false);
  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
      if (resetOnHide.current) {
        resetOnHide.current = false;
        busy.current = false;
        setPhase("idle");
      }
    };
  }, []);

  // The same rule as the server: the first office on the route with no
  // condition and a confirmed email, so the preview names the office that gets it.
  const officeId = reportOfficeId(verdict.authorities, getAuthority);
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

  const onSend = async () => {
    if (busy.current || !online) return;
    busy.current = true;
    setPhase("sending");
    // Fetch the confirmation page while the report is being sent.
    router.prefetch("/report/sent");
    const outcome = await sendReport(reportRequestBody(session, officeId));
    if (outcome.kind !== "sent") {
      busy.current = false;
      setPhase(outcome.kind);
      return;
    }
    // Sent. The button stays off ("Sending…") until the next page opens.
    const sentAt = new Date();
    const sentId =
      outcome.authority_id !== null && verdict.authorities.some((r) => r.id === outcome.authority_id)
        ? outcome.authority_id
        : officeId;
    const sent = { report_ref: outcome.ref, sent_at: sentAt.toISOString() };
    // Saved with Save already: add the reference number to that case.
    // Otherwise save it now, with the same fields as the Save button.
    // Only a case that matches this answer is updated, never another check's.
    const earlier = savedCaseId();
    const matches =
      earlier !== null &&
      listCases().some(
        (c) =>
          c.id === earlier &&
          c.status === verdict.status &&
          c.rule_id === (verdict.rule?.id ?? null) &&
          c.amount_ngn === session.demand.amount_ngn,
      );
    let caseId = matches && earlier !== null ? (updateCase(earlier, sent)?.id ?? null) : null;
    if (caseId === null) {
      const sentOffice = getAuthority(sentId);
      const template = (l: Language) =>
        buildComplaint({ verdict, session, authority: sentOffice, lang: l });
      caseId =
        saveCase({
          ...caseFieldsFromVerdict(verdict),
          authority_ids: caseAuthorityIds(verdict.authorities, sentId),
          demand_name: session.demand_name,
          amount_ngn: session.demand.amount_ngn,
          drafts: { en: template("en"), yo: template("yo") },
          ...sent,
        })?.id ?? null;
    }
    // Only the 9 receipt fields go to the confirmation page: no typed name.
    getBrowserSentStore().save(
      makeSentReceipt({ outcome, authorityId: sentId, verdict, demand: session.demand, caseId, sentAt }),
    );
    onSent();
    if (shown.current) {
      resetOnHide.current = true;
    } else {
      // Already hidden (the person left while it was sending): reset now.
      busy.current = false;
      setPhase("idle");
    }
    // Replace, not push: the phone's Back button cannot return to Send.
    router.replace("/report/sent");
  };

  const sending = phase === "sending";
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
        ) : phase === "busy" ? (
          <p role="alert" className="text-lg font-semibold text-prohibited">
            {t("report.send_busy")}
          </p>
        ) : phase === "busy_all" ? (
          <p role="alert" className="text-lg font-semibold text-prohibited">
            {t("report.send_busy_all")}
          </p>
        ) : phase === "failed" ? (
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
        <p className="text-base text-grey">{t("report.preview_ref")}</p>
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
                <span className="break-words text-grey">{t("report.contact_source", { source: detail.source })}</span>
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
  onSaved,
  showBack = true,
}: {
  session: CheckSession;
  verdict: Verdict;
  /** Called with the case id when the Save button saved the case. */
  onSaved?: (id: string) => void;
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
    if (result) onSaved?.(result.id);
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
