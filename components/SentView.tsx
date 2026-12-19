"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { defaultFollowUp } from "@/lib/cases";
import { copyText } from "@/lib/clipboard";
import type { Status } from "@/lib/engine";
import { REGISTER, getAuthority } from "@/lib/engine/data";
import { formatDateTime, formatDay, formatNaira } from "@/lib/format";
import { useI18n } from "@/lib/i18n/provider";
import { getBrowserSentStore, type SentReceipt } from "@/lib/sent-receipt";
import { StatusIcon } from "./StatusIcon";

// Next.js keeps this page hidden in memory after you leave it, so it listens
// for the next sent report instead of showing the old one.
const subscribe = (onChange: () => void) => getBrowserSentStore().subscribe(onChange);
const readReceipt = () => getBrowserSentStore().load();
// On the server (and during hydration) the receipt is not known yet.
const readOnServer = () => undefined;

/** Text colour per verdict, from the BRIEF palette. Always with the icon and the words. */
const STATUS_TEXT: Partial<Record<Status, string>> = {
  PROHIBITED: "text-prohibited",
  AMOUNT_DIFFERS: "text-amber",
  NOT_ON_LIST: "text-navy",
};

/** Confirmation page after Send report: /report/sent. Reads only the sent receipt. */
export function SentView() {
  const { t } = useI18n();
  const receipt = useSyncExternalStore(subscribe, readReceipt, readOnServer);

  if (receipt === undefined) {
    return <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6" />;
  }

  if (receipt === null) {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">{t("sent.none")}</h1>
        <ButtonLink href="/check">{t("report.start")}</ButtonLink>
      </Shell>
    );
  }

  // A new report gets a fresh page (focus, Copy button), keyed by its send time.
  return <Sent key={`${receipt.sent_at} ${receipt.ref ?? ""}`} receipt={receipt} />;
}

function Sent({ receipt }: { receipt: SentReceipt }) {
  const { lang, t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);

  // Screen readers and keyboards start at the news: the report was sent.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  const office = getAuthority(receipt.authority_id);
  const officeName = lang === "yo" ? office.name_yo : office.name_en;
  const rule = receipt.rule_id ? (REGISTER.rules.find((r) => r.id === receipt.rule_id) ?? null) : null;
  const demand = rule
    ? lang === "yo"
      ? rule.name_yo
      : rule.name_en
    : receipt.demand_kind
      ? t(`kind.${receipt.demand_kind}`)
      : t("cases.unnamed");
  // The same follow-up date My Cases gives a case saved at the send time.
  const followUp = formatDay(defaultFollowUp(receipt.sent_at));

  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <CheckIcon />
        <h1
          ref={heading}
          tabIndex={-1}
          data-testid="sent-title"
          className="text-3xl font-bold text-navy"
        >
          {t("report.sent_title")}
        </h1>
      </div>

      {receipt.ref !== null && <RefCard reference={receipt.ref} />}

      <Card title={t("sent.where_title")}>
        <p className="text-lg" data-testid="sent-where">
          {receipt.to === "inbox"
            ? t("report.sent_inbox", { office: officeName })
            : t("report.sent_office", { office: officeName })}
        </p>
      </Card>

      <Card title={t("sent.what_title")}>
        <dl className="flex flex-col gap-3 text-lg" data-testid="sent-what">
          <Row label={t("sent.label_demand")}>{demand}</Row>
          {receipt.amount_ngn !== null && (
            <Row label={t("sent.label_amount")}>{formatNaira(receipt.amount_ngn)}</Row>
          )}
          <Row label={t("sent.label_answer")}>
            <span
              className={`flex items-center gap-2 font-bold ${STATUS_TEXT[receipt.status] ?? "text-navy"}`}
            >
              <StatusIcon status={receipt.status} className="shrink-0" />
              {t(`status.${receipt.status}`)}
            </span>
          </Row>
          <Row label={t("sent.label_sent")}>{formatDateTime(new Date(receipt.sent_at))}</Row>
        </dl>
      </Card>

      <Card title={t("sent.next_title")}>
        <ol className="flex list-decimal flex-col gap-2 pl-6 text-lg" data-testid="sent-next">
          {receipt.to === "inbox" ? (
            <>
              <li>{t("sent.step_desk_reads")}</li>
              <li>{t("sent.step_desk_passes", { office: officeName })}</li>
            </>
          ) : (
            <li>{t("sent.step_office_reads", { office: officeName })}</li>
          )}
          {receipt.case_id !== null && <li>{t("sent.step_check", { date: followUp })}</li>}
        </ol>
        {receipt.case_id === null && (
          <p className="text-lg font-semibold">{t("report.save_failed")}</p>
        )}
        <p className="text-lg">{t("sent.no_promise")}</p>
      </Card>

      <p className="rounded-lg border-2 border-amber bg-white p-3 text-lg font-semibold">
        {t("sent.calm")}
      </p>

      <div className="flex flex-col gap-3">
        <ButtonLink href="/check">{t("report.check_another")}</ButtonLink>
        <ButtonLink href="/cases" secondary>
          {t("report.go_cases")}
        </ButtonLink>
        <Link
          href="/"
          className="flex min-h-12 items-center justify-center self-center px-4 text-lg font-semibold text-teal underline"
        >
          {t("sent.home")}
        </Link>
      </div>
    </Shell>
  );
}

/** The reference number, large and spaced out, with a Copy button. */
function RefCard({ reference }: { reference: string }) {
  const { t } = useI18n();
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  const onCopy = async () => {
    setCopy((await copyText(reference)) ? "copied" : "failed");
  };

  return (
    <section
      aria-labelledby="ref-title"
      data-testid="sent-ref"
      className="flex flex-col gap-3 rounded-lg border-2 border-teal bg-white p-4"
    >
      <h2 id="ref-title" className="text-lg font-semibold">
        {t("sent.ref_title")}
      </h2>
      <p
        lang="en"
        data-testid="sent-ref-value"
        className="text-[1.75rem] leading-tight font-bold tracking-wider break-all text-navy tabular-nums"
      >
        {reference}
      </p>
      <button
        type="button"
        onClick={onCopy}
        data-testid="sent-copy"
        className="flex min-h-12 w-full items-center justify-center rounded-lg bg-teal px-4 text-lg font-bold text-white"
      >
        {copy === "copied" ? t("report.copied") : t("report.copy")}
      </button>
      {/* The button already says "Copied" on screen; this line tells screen readers. */}
      <p
        role="status"
        aria-live="polite"
        className={copy === "failed" ? "text-lg font-semibold" : "sr-only"}
      >
        {copy === "copied" ? t("report.copied") : copy === "failed" ? t("report.copy_failed") : ""}
      </p>
      <p className="text-lg">{t("sent.ref_keep")}</p>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-base text-grey">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="72"
      height="72"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-testid="sent-check"
      className="shrink-0 text-approved"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M7 12.5l3.5 3.5L17 9" />
    </svg>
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
