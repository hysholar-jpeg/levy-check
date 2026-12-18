"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState, type ReactNode } from "react";
import {
  buildPickDemand,
  createSession,
  DEMAND_KINDS_FOR_TRADE,
  getBrowserSessionStore,
  KWARA_LGAS,
  parseAmount,
  TRADES,
  type Trade,
} from "@/lib/check-session";
import type {
  CollectorType,
  DemandKind,
  Frequency,
  PlaceType,
  Receipt,
} from "@/lib/engine/schema";
import { COLLECTOR_TYPES, FREQUENCIES, PLACE_TYPES, RECEIPTS } from "@/lib/engine/vocab";
import { formatNaira } from "@/lib/format";
import { useI18n } from "@/lib/i18n/provider";
import { ChoiceButton } from "./ChoiceButton";

const TOTAL_STEPS = 4;

/** Pick flow (BRIEF 4.1 screen 2, 4.2): one question per screen. */
export function CheckFlow() {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [trade, setTrade] = useState<Trade | null>(null);
  const [kind, setKind] = useState<DemandKind | null>(null);
  const [demandName, setDemandName] = useState("");
  const [collector, setCollector] = useState<CollectorType | null>(null);
  const [amountText, setAmountText] = useState("");
  const [frequency, setFrequency] = useState<Frequency | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [place, setPlace] = useState<PlaceType | null>(null);
  const [lga, setLga] = useState("");

  // Move focus to the new question so screen readers announce it.
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  const chooseTrade = (value: Trade) => {
    setTrade(value);
    if (kind !== null && !DEMAND_KINDS_FOR_TRADE[value].includes(kind)) setKind(null);
    setStep(1);
  };

  const chooseKind = (value: DemandKind) => {
    setKind(value);
    // "Something else" shows the optional name box and a Next button.
    if (value !== "other") setStep(2);
  };

  const chooseCollector = (value: CollectorType) => {
    setCollector(value);
    setStep(3);
  };

  const submit = () => {
    if (kind === null || collector === null) return;
    const demand = buildPickDemand({
      demand_kind: kind,
      collector_type: collector,
      amount_ngn: parseAmount(amountText),
      frequency,
      receipt,
      place_type: place,
      lga: lga === "" ? null : lga,
    });
    const session = createSession({
      demand,
      trade,
      demand_name: kind === "other" ? demandName : null,
    });
    getBrowserSessionStore().save(session);
    // Next.js keeps this page alive (hidden) after leaving it. Clear the
    // answers in the same transition as the navigation, so "Check another
    // demand" starts at step 1 without a flash.
    startTransition(() => {
      setStep(0);
      setTrade(null);
      setKind(null);
      setDemandName("");
      setCollector(null);
      setAmountText("");
      setFrequency(null);
      setReceipt(null);
      setPlace(null);
      setLga("");
      router.push("/result");
    });
  };

  const questions = [
    t("pick.q_trade"),
    t("pick.q_kind"),
    t("pick.q_collector"),
    t("pick.q_details"),
  ];
  const amount = parseAmount(amountText);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        {step === 0 ? (
          <Link
            href="/"
            className="flex min-h-12 items-center rounded-lg px-2 text-lg font-semibold text-teal underline"
          >
            <span aria-hidden="true">←</span> {t("pick.back")}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="flex min-h-12 items-center rounded-lg px-2 text-lg font-semibold text-teal underline"
          >
            <span aria-hidden="true">←</span> {t("pick.back")}
          </button>
        )}
        <ProgressDots step={step} label={t("pick.progress", { step: step + 1, total: TOTAL_STEPS })} />
      </div>

      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold text-navy outline-none">
        {questions[step]}
      </h1>

      {step === 0 && (
        <ul className="flex flex-col gap-3">
          {TRADES.map((value) => (
            <li key={value}>
              <ChoiceButton selected={trade === value} onClick={() => chooseTrade(value)}>
                {t(`trade.${value}`)}
              </ChoiceButton>
            </li>
          ))}
        </ul>
      )}

      {step === 1 && trade !== null && (
        <>
          <ul className="flex flex-col gap-3">
            {DEMAND_KINDS_FOR_TRADE[trade].map((value) => (
              <li key={value}>
                <ChoiceButton selected={kind === value} onClick={() => chooseKind(value)}>
                  {t(`kind.${value}`)}
                </ChoiceButton>
              </li>
            ))}
          </ul>
          {kind === "other" && (
            <div className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
              <label htmlFor="demand-name" className="text-lg font-semibold">
                {t("pick.other_name_label")}
              </label>
              <p id="demand-name-hint" className="text-base text-grey">
                {t("pick.other_name_hint")}
              </p>
              <input
                id="demand-name"
                type="text"
                value={demandName}
                maxLength={60}
                autoComplete="off"
                aria-describedby="demand-name-hint"
                onChange={(e) => setDemandName(e.target.value)}
                className="min-h-12 rounded-lg border-2 border-line px-3 text-lg"
              />
              <PrimaryButton onClick={() => setStep(2)}>{t("pick.next")}</PrimaryButton>
            </div>
          )}
        </>
      )}

      {step === 2 && (
        <ul className="flex flex-col gap-3">
          {COLLECTOR_TYPES.map((value) => (
            <li key={value}>
              <ChoiceButton selected={collector === value} onClick={() => chooseCollector(value)}>
                {t(`collector.${value}`)}
              </ChoiceButton>
            </li>
          ))}
        </ul>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="amount" className="text-lg font-semibold">
              {t("pick.amount_label")}
            </label>
            <p id="amount-hint" className="text-base text-grey">
              {t("pick.amount_hint")}
            </p>
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="text-xl font-bold">
                N
              </span>
              <input
                id="amount"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={amountText}
                aria-describedby="amount-hint"
                onChange={(e) => setAmountText(e.target.value.replace(/\D/g, "").slice(0, 12))}
                className="min-h-12 w-full rounded-lg border-2 border-line px-3 text-lg"
              />
            </div>
            {amount !== null && (
              <p className="text-base text-grey" aria-live="polite">
                {formatNaira(amount)}
              </p>
            )}
          </div>

          <ButtonGroup label={t("pick.freq_label")} columns={2}>
            {FREQUENCIES.map((value) => (
              <ChoiceButton
                key={value}
                selected={frequency === value}
                onClick={() => setFrequency(frequency === value ? null : value)}
              >
                {t(`freq.${value}`)}
              </ChoiceButton>
            ))}
          </ButtonGroup>

          <ButtonGroup label={t("pick.receipt_label")} columns={3}>
            {RECEIPTS.map((value) => (
              <ChoiceButton
                key={value}
                selected={receipt === value}
                onClick={() => setReceipt(receipt === value ? null : value)}
              >
                {t(`receipt.${value}`)}
              </ChoiceButton>
            ))}
          </ButtonGroup>

          <ButtonGroup label={t("pick.place_label")} columns={2}>
            {PLACE_TYPES.map((value) => (
              <ChoiceButton
                key={value}
                selected={place === value}
                onClick={() => setPlace(place === value ? null : value)}
              >
                {t(`place.${value}`)}
              </ChoiceButton>
            ))}
          </ButtonGroup>

          <div className="flex flex-col gap-2">
            <label htmlFor="lga" className="text-lg font-semibold">
              {t("pick.lga_label")}
            </label>
            <select
              id="lga"
              value={lga}
              onChange={(e) => setLga(e.target.value)}
              className="min-h-12 rounded-lg border-2 border-line bg-white px-3 text-lg"
            >
              <option value="">{t("pick.lga_none")}</option>
              {KWARA_LGAS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <PrimaryButton onClick={submit}>{t("pick.submit")}</PrimaryButton>
        </div>
      )}
    </main>
  );
}

function ProgressDots({ step, label }: { step: number; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-base text-grey">{label}</span>
      <ol className="flex gap-2" aria-hidden="true">
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <li
            key={i}
            className={`h-3 w-3 rounded-full border-2 border-teal ${i <= step ? "bg-teal" : "bg-white"}`}
          />
        ))}
      </ol>
    </div>
  );
}

function ButtonGroup({
  label,
  columns,
  children,
}: {
  label: string;
  columns: 2 | 3;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-lg font-semibold">{label}</legend>
      <div className={`grid gap-3 ${columns === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {children}
      </div>
    </fieldset>
  );
}

function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-14 w-full rounded-lg bg-teal px-4 py-3 text-lg font-bold text-white"
    >
      {children}
    </button>
  );
}
