"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  buildPickDemand,
  createSession,
  getBrowserSessionStore,
  listFrequencyFor,
  parseAmount,
  PICK_KINDS,
  typedDemandName,
} from "@/lib/check-session";
import { REGISTER } from "@/lib/engine/data";
import type { DemandKind } from "@/lib/engine/schema";
import { formatNaira } from "@/lib/format";
import { useI18n } from "@/lib/i18n/provider";
import { ChoiceButton } from "./ChoiceButton";

const TOTAL_STEPS = 2;

/**
 * Pick flow (BRIEF 4.1 screen 2): two short questions, one per screen.
 * Step 1: what were you asked to pay for? Step 2: how much?
 */
export function CheckFlow() {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState<0 | 1>(0);
  const [kind, setKind] = useState<DemandKind | null>(null);
  const [demandName, setDemandName] = useState("");
  const [amountText, setAmountText] = useState("");

  // Next.js keeps this page alive but hidden after the user leaves /check
  // (Cache Components hides it with React Activity), so the answers would
  // still be there on return. Activity runs Effect cleanups when it hides the
  // page: clear the answers then, for every way out (header link, Back link,
  // browser Back, "See the answer"). Coming back always starts at step 1, empty.
  useLayoutEffect(() => {
    return () => {
      setStep(0);
      setKind(null);
      setDemandName("");
      setAmountText("");
    };
  }, []);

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

  // "Something else" opens the name box under the list: bring it into view.
  const otherBox = useRef<HTMLDivElement>(null);

  const chooseKind = (value: DemandKind) => {
    setKind(value);
    if (value === "other") {
      requestAnimationFrame(() => otherBox.current?.scrollIntoView({ block: "nearest" }));
      return;
    }
    setStep(1);
  };

  /** `amount` null means "I don't know the amount" (or the box was left empty). */
  const submit = (amount: number | null) => {
    if (kind === null) return;
    const session = createSession({
      demand: buildPickDemand({ demand_kind: kind, amount_ngn: amount }),
      trade: null,
      demand_name: typedDemandName(kind, demandName),
    });
    getBrowserSessionStore().save(session);
    // The answers are cleared when the page hides (see above).
    router.push("/result");
  };

  const amount = parseAmount(amountText);
  // Step 2 says what was chosen, and how often our list says it is paid.
  const chosenLabel = kind === null ? "" : (typedDemandName(kind, demandName) ?? t(`kind.${kind}`));
  const listFrequency = kind === null ? null : listFrequencyFor(kind, REGISTER);
  const backClass = "flex min-h-12 items-center rounded-lg px-2 text-lg font-semibold text-teal underline";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        {step === 0 ? (
          <Link href="/" className={backClass}>
            <span aria-hidden="true">←</span> {t("pick.back")}
          </Link>
        ) : (
          <button type="button" onClick={() => setStep(0)} className={backClass}>
            <span aria-hidden="true">←</span> {t("pick.back")}
          </button>
        )}
        <ProgressDots step={step} label={t("pick.progress", { step: step + 1, total: TOTAL_STEPS })} />
      </div>

      <h1
        id="pick-question"
        ref={heading}
        tabIndex={-1}
        className="text-2xl font-bold text-navy outline-none"
      >
        {step === 0 ? t("pick.q_kind") : t("pick.q_amount")}
      </h1>

      {step === 0 && (
        <>
          <ul className="flex flex-col gap-3">
            {PICK_KINDS.map((value) => (
              <li key={value}>
                <ChoiceButton selected={kind === value} onClick={() => chooseKind(value)}>
                  {t(`kind.${value}`)}
                </ChoiceButton>
              </li>
            ))}
          </ul>
          {kind === "other" && (
            <div
              ref={otherBox}
              className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4"
            >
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
              <PrimaryButton onClick={() => setStep(1)}>{t("pick.next")}</PrimaryButton>
            </div>
          )}
        </>
      )}

      {step === 1 && (
        <div className="-mt-2 flex flex-col gap-1">
          <p id="pick-for" className="text-lg font-semibold text-navy break-words">
            {t("pick.for_kind", { kind: chosenLabel })}
          </p>
          {listFrequency !== null && (
            <p id="pick-list-frequency" className="text-base text-grey">
              {t("pick.list_frequency", { frequency: t(`freq_text.${listFrequency}`) })}
            </p>
          )}
        </div>
      )}

      {step === 1 && (
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            submit(amount);
          }}
        >
          <div className="flex flex-col gap-2">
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
                aria-labelledby="pick-question"
                aria-describedby={
                  listFrequency !== null ? "pick-for pick-list-frequency amount-hint" : "pick-for amount-hint"
                }
                onChange={(e) => setAmountText(e.target.value.replace(/\D/g, "").slice(0, 12))}
                className="min-h-14 w-full rounded-lg border-2 border-line px-3 text-xl"
              />
            </div>
            {/* Always in the page, so screen readers hear the first digits too. */}
            <p className="min-h-7 text-lg font-semibold text-navy" aria-live="polite">
              {amount !== null ? formatNaira(amount) : ""}
            </p>
          </div>

          <button
            type="submit"
            className="min-h-14 w-full rounded-lg bg-teal px-4 py-3 text-lg font-bold text-white"
          >
            {t("pick.submit")}
          </button>
          <button
            type="button"
            onClick={() => submit(null)}
            className="min-h-14 w-full rounded-lg border-2 border-teal bg-white px-4 py-3 text-lg font-bold text-teal"
          >
            {t("pick.unknown_amount")}
          </button>
        </form>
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
