"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { getAiStatus } from "@/lib/ai-status";
import { createSession, getBrowserSessionStore, parseAmount } from "@/lib/check-session";
import type { Demand } from "@/lib/engine";
import { COLLECTOR_TYPES, DEMAND_KINDS, FREQUENCIES, PLACE_TYPES, RECEIPTS } from "@/lib/engine/vocab";
import { formatNaira } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";
import { ImageError, downscaleToJpeg } from "@/lib/image";
import { MAX_TEXT_CHARS } from "@/lib/limits";
import {
  buildScanDemand,
  fieldsFromDemand,
  parseExtractAnswer,
  type ScanFieldName,
  type ScanFields,
} from "@/lib/scan";
import { ChoiceButton } from "./ChoiceButton";
import { VoiceInput } from "./VoiceInput";

/** Longer than the server's 20 second timeout plus one retry. */
const REQUEST_TIMEOUT_MS = 45_000;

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

type ErrorKey = "scan.error_too_large" | "scan.error_busy" | "scan.error_generic";

type Phase =
  | { name: "input"; error: ErrorKey | null }
  | { name: "loading" }
  | { name: "not_levy" }
  | { name: "unavailable" }
  | {
      name: "review";
      read: Demand;
      demandName: string | null;
      fields: ScanFields;
      edited: ReadonlySet<ScanFieldName>;
    };

type ChoiceField = Exclude<ScanFieldName, "amount_ngn">;

const CHOICES: Record<ChoiceField, { values: readonly string[]; prefix: string; label: MessageKey }> = {
  demand_kind: { values: DEMAND_KINDS, prefix: "kind", label: "scan.field_kind" },
  frequency: { values: FREQUENCIES, prefix: "freq", label: "scan.field_freq" },
  collector_type: { values: COLLECTOR_TYPES, prefix: "collector", label: "scan.field_collector" },
  receipt: { values: RECEIPTS, prefix: "receipt", label: "scan.field_receipt" },
  place_type: { values: PLACE_TYPES, prefix: "place", label: "scan.field_place" },
};

/** Photo or text input (BRIEF 4.1 screen 3, 7 A1). The verdict still comes from evaluate(). */
export function ScanFlow() {
  const { t } = useI18n();
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, readOnline, readOnlineOnServer);
  const [phase, setPhase] = useState<Phase>({ name: "input", error: null });
  const [text, setText] = useState("");
  // True while the microphone is open. The box is read-only then, so typing and speech cannot clash.
  const [listening, setListening] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // If AI is switched off on the server, say so straight away and point to Pick.
  useEffect(() => {
    let active = true;
    void getAiStatus().then((available) => {
      if (active && !available) setPhase((p) => (p.name === "input" ? { name: "unavailable" } : p));
    });
    return () => {
      active = false;
    };
  }, []);

  /** Send to /api/extract. The photo is only in memory for this request. */
  const send = async (body: { image: string } | { text: string }) => {
    setPhase({ name: "loading" });
    if (!(await getAiStatus())) return setPhase({ name: "unavailable" });
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (res.status === 413) return setPhase({ name: "input", error: "scan.error_too_large" });
      if (res.status === 429) return setPhase({ name: "input", error: "scan.error_busy" });
      if (res.status === 400) return setPhase({ name: "input", error: "scan.error_generic" });
      if (!res.ok) return setPhase({ name: "unavailable" });
      const answer = parseExtractAnswer(await res.json());
      if (answer === null) return setPhase({ name: "unavailable" });
      if (answer.kind === "not_levy") return setPhase({ name: "not_levy" });
      setPhase({
        name: "review",
        read: answer.demand,
        demandName: answer.demand_name,
        fields: fieldsFromDemand(answer.demand),
        edited: new Set(),
      });
    } catch {
      // Network error, timeout or a broken answer.
      setPhase({ name: "unavailable" });
    } finally {
      window.clearTimeout(timer);
    }
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Drop the input's reference to the file; we keep nothing.
    e.target.value = "";
    if (!file) return;
    setPhase({ name: "loading" });
    let image: string;
    try {
      image = (await downscaleToJpeg(file)).base64;
    } catch (err) {
      const tooLarge = err instanceof ImageError && err.code === "too_large";
      return setPhase({ name: "input", error: tooLarge ? "scan.error_too_large" : "scan.error_generic" });
    }
    await send({ image });
  };

  const onText = () => {
    const trimmed = text.trim();
    if (trimmed === "") return;
    void send({ text: trimmed });
  };

  const reset = () => {
    setText("");
    setPhase({ name: "input", error: null });
  };

  const confirm = () => {
    if (phase.name !== "review") return;
    const demand = buildScanDemand({ read: phase.read, fields: phase.fields, edited: phase.edited });
    const session = createSession({ demand, trade: null, demand_name: phase.demandName });
    getBrowserSessionStore().save(session);
    router.push("/result");
  };

  if (!online && phase.name !== "review") {
    return (
      <Screen>
        <h1 className="text-2xl font-bold text-navy">{t("scan.offline_title")}</h1>
        <p className="text-lg">{t("scan.offline_text")}</p>
        {/* No prefetch while offline: it can only fail. */}
        <PrimaryLink href="/check" prefetch={false}>
          {t("scan.use_questions")}
        </PrimaryLink>
      </Screen>
    );
  }

  if (phase.name === "loading") {
    return (
      <Screen>
        <h1 className="text-2xl font-bold text-navy">{t("scan.title")}</h1>
        <p role="status" aria-live="polite" className="flex items-center gap-3 text-lg">
          <span
            aria-hidden="true"
            className="inline-block h-6 w-6 animate-spin rounded-full border-4 border-line border-t-teal"
          />
          {t("scan.loading")}
        </p>
      </Screen>
    );
  }

  if (phase.name === "unavailable") {
    return (
      <Screen>
        <h1 className="text-2xl font-bold text-navy">{t("scan.title")}</h1>
        <p role="alert" className="rounded-lg border border-line bg-white p-4 text-lg">
          {t("scan.unavailable")}
        </p>
        <PrimaryLink href="/check">{t("scan.use_questions")}</PrimaryLink>
      </Screen>
    );
  }

  if (phase.name === "not_levy") {
    return (
      <Screen>
        <h1 className="text-2xl font-bold text-navy">{t("scan.not_levy_title")}</h1>
        <p className="text-lg">{t("scan.not_levy_text")}</p>
        <button
          type="button"
          onClick={reset}
          className="min-h-14 w-full rounded-lg bg-teal px-4 py-3 text-lg font-bold text-white"
        >
          {t("scan.try_again")}
        </button>
        <SecondaryLink href="/check">{t("scan.use_questions")}</SecondaryLink>
      </Screen>
    );
  }

  if (phase.name === "review") {
    const setField = <K extends ScanFieldName>(key: K, value: ScanFields[K]) => {
      const edited = new Set(phase.edited);
      edited.add(key);
      setPhase({ ...phase, fields: { ...phase.fields, [key]: value }, edited });
    };
    return (
      <Screen>
        <h1 className="text-2xl font-bold text-navy">{t("scan.review_title")}</h1>
        <p className="text-base text-grey">{t("scan.review_hint")}</p>
        <ul className="flex flex-col gap-3">
          <ChoiceRow field="demand_kind" fields={phase.fields} onChange={setField} />
          <AmountRow value={phase.fields.amount_ngn} onChange={(v) => setField("amount_ngn", v)} />
          <ChoiceRow field="frequency" fields={phase.fields} onChange={setField} />
          <ChoiceRow field="collector_type" fields={phase.fields} onChange={setField} />
          <ChoiceRow field="receipt" fields={phase.fields} onChange={setField} />
          <ChoiceRow field="place_type" fields={phase.fields} onChange={setField} />
        </ul>
        <button
          type="button"
          onClick={confirm}
          className="min-h-14 w-full rounded-lg bg-teal px-4 py-3 text-lg font-bold text-white"
        >
          {t("scan.confirm")}
        </button>
        <button
          type="button"
          onClick={reset}
          className="flex min-h-12 items-center justify-center self-center px-4 text-lg font-semibold text-teal underline"
        >
          {t("scan.start_over")}
        </button>
      </Screen>
    );
  }

  // Input
  return (
    <Screen>
      <h1 className="text-2xl font-bold text-navy">{t("scan.title")}</h1>
      <p className="text-lg">{t("scan.intro")}</p>
      {phase.error !== null && (
        <p role="alert" className="rounded-lg border border-amber bg-white p-4 text-lg">
          {t(phase.error)}
        </p>
      )}

      <section className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
        <p id="photo-hint" className="text-base">
          {t("scan.photo_hint")}
        </p>
        <input
          ref={fileInput}
          id="photo"
          type="file"
          accept="image/*"
          onChange={onPhoto}
          aria-describedby="photo-hint"
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="min-h-16 w-full rounded-lg bg-teal px-4 py-4 text-xl font-bold text-white"
        >
          {t("scan.photo_button")}
        </button>
        <p className="text-base text-grey">{t("scan.privacy")}</p>
      </section>

      <p className="text-center text-lg font-semibold text-grey">{t("scan.or")}</p>

      <section className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
        <label htmlFor="scan-text" className="text-lg font-semibold">
          {t("scan.text_label")}
        </label>
        <p id="scan-text-hint" className="text-base text-grey">
          {t("scan.text_hint")}
        </p>
        <textarea
          id="scan-text"
          value={text}
          maxLength={MAX_TEXT_CHARS}
          rows={5}
          autoComplete="off"
          readOnly={listening}
          aria-describedby="scan-text-hint"
          onChange={(e) => setText(e.target.value)}
          className="rounded-lg border-2 border-line px-3 py-2 text-lg"
        />
        <VoiceInput
          value={text}
          onChange={setText}
          maxChars={MAX_TEXT_CHARS}
          onListeningChange={setListening}
        />
        <button
          type="button"
          onClick={onText}
          disabled={text.trim() === "" || listening}
          className="min-h-14 w-full rounded-lg border-2 border-teal bg-white px-4 py-3 text-lg font-bold text-teal disabled:opacity-50"
        >
          {t("scan.text_submit")}
        </button>
      </section>
    </Screen>
  );
}

function ChoiceRow<K extends ChoiceField>({
  field,
  fields,
  onChange,
}: {
  field: K;
  fields: ScanFields;
  onChange: (key: K, value: ScanFields[K]) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { values, prefix, label } = CHOICES[field];
  const value = fields[field];
  const labelFor = (v: string) => t(`${prefix}.${v}` as MessageKey);
  const headingId = `row-${field}`;

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p id={headingId} className="text-base text-grey">
            {t(label)}
          </p>
          <p className="text-lg font-semibold text-navy">
            {value === null ? t("scan.not_read") : labelFor(value)}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-describedby={headingId}
          onClick={() => setOpen(!open)}
          className="min-h-12 shrink-0 rounded-lg border-2 border-teal px-4 text-base font-semibold text-teal"
        >
          {t("scan.change")}
        </button>
      </div>
      {open && (
        <div role="group" aria-labelledby={headingId} className="flex flex-col gap-2">
          {values.map((v) => (
            <ChoiceButton
              key={v}
              selected={value === v}
              onClick={() => {
                onChange(field, v as ScanFields[K]);
                setOpen(false);
              }}
            >
              {labelFor(v)}
            </ChoiceButton>
          ))}
        </div>
      )}
    </li>
  );
}

function AmountRow({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const { t } = useI18n();
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-line bg-white p-4">
      <label htmlFor="scan-amount" className="text-base text-grey">
        {t("scan.field_amount")}
      </label>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="text-xl font-bold">
          N
        </span>
        <input
          id="scan-amount"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          placeholder={t("scan.not_read")}
          value={value === null ? "" : String(value)}
          aria-describedby="scan-amount-hint"
          onChange={(e) => onChange(parseAmount(e.target.value.slice(0, 12)))}
          className="min-h-12 w-full rounded-lg border-2 border-line px-3 text-lg"
        />
      </div>
      <p id="scan-amount-hint" className="text-base text-grey">
        {value === null ? t("pick.amount_hint") : formatNaira(value)}
      </p>
    </li>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">{children}</main>;
}

function PrimaryLink({
  href,
  prefetch,
  children,
}: {
  href: string;
  prefetch?: false;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className="flex min-h-14 items-center justify-center rounded-lg bg-teal px-4 py-3 text-center text-lg font-bold text-white"
    >
      {children}
    </Link>
  );
}

function SecondaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center justify-center rounded-lg border-2 border-teal bg-white px-4 py-3 text-center text-lg font-bold text-teal"
    >
      {children}
    </Link>
  );
}
