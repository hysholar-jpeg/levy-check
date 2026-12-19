"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n/provider";
import {
  SPEECH_LANG,
  SPEECH_LANG_FALLBACK,
  classifySpeechError,
  getSpeechRecognition,
  joinTranscript,
  transcriptFrom,
  type SpeechProblem,
  type SpeechRecognitionLike,
} from "@/lib/speech";

type Status = "idle" | "listening" | SpeechProblem;

const PROBLEM_KEY = {
  denied: "scan.voice_denied",
  no_speech: "scan.voice_no_speech",
  failed: "scan.voice_failed",
} as const;

// Support is a fact about the browser: the server render says "no", the browser then says what is true.
const subscribeNothing = () => () => {};
const readSupported = () => getSpeechRecognition(window) !== null;
const readSupportedOnServer = () => false;

/**
 * English speech to text for the message box, using the browser's own recognition.
 * We never touch the sound: no recording, no upload, no storage. The words land in the
 * box, where the person can fix them before anything is read or checked.
 */
export function VoiceInput({
  value,
  onChange,
  maxChars,
  onListeningChange,
}: {
  value: string;
  onChange: (value: string) => void;
  maxChars: number;
  onListeningChange: (listening: boolean) => void;
}) {
  const { t } = useI18n();
  const supported = useSyncExternalStore(subscribeNothing, readSupported, readSupportedOnServer);
  const [status, setStatus] = useState<Status>("idle");
  const recognition = useRef<SpeechRecognitionLike | null>(null);

  // Handlers read the latest callbacks from here, not from the render that started listening.
  const callbacks = useRef({ onChange, onListeningChange });
  useEffect(() => {
    callbacks.current = { onChange, onListeningChange };
  });

  /** Stop and forget the current round without any more events reaching us. */
  const release = () => {
    const current = recognition.current;
    recognition.current = null;
    if (!current) return;
    current.onresult = null;
    current.onerror = null;
    current.onend = null;
    try {
      current.abort();
    } catch {
      // Already stopped.
    }
  };

  // Leaving the page (or switching to a photo) must switch the microphone off.
  useEffect(() => {
    return () => {
      release();
      callbacks.current.onListeningChange(false);
    };
  }, []);

  const listen = (lang: string, base: string) => {
    const Recognition = getSpeechRecognition(window);
    if (!Recognition) return setStatus("failed");

    release();
    const rec = new Recognition();
    rec.lang = lang;
    // One phrase per tap is the most reliable setting on phones. Tap again to add more.
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let heardSomething = false;
    let problem: SpeechProblem | null = null;
    let retryUsEnglish = false;

    rec.onresult = (event) => {
      const spoken = transcriptFrom(event.results);
      if (spoken.trim() !== "") heardSomething = true;
      callbacks.current.onChange(joinTranscript(base, spoken, maxChars));
    };
    rec.onerror = (event) => {
      const action = classifySpeechError(event.error);
      if (action.kind === "retry_us_english") retryUsEnglish = true;
      if (action.kind === "problem") problem = action.problem;
    };
    rec.onend = () => {
      if (recognition.current !== rec) return;
      recognition.current = null;
      if (retryUsEnglish && lang !== SPEECH_LANG_FALLBACK) {
        listen(SPEECH_LANG_FALLBACK, base);
        return;
      }
      callbacks.current.onListeningChange(false);
      setStatus(problem ?? (heardSomething ? "idle" : "no_speech"));
    };

    recognition.current = rec;
    try {
      rec.start();
    } catch {
      recognition.current = null;
      callbacks.current.onListeningChange(false);
      return setStatus("failed");
    }
    callbacks.current.onListeningChange(true);
    setStatus("listening");
  };

  const toggle = () => {
    if (status === "listening") {
      // stop() lets the browser finish the words it already heard, then it calls onend.
      recognition.current?.stop();
      return;
    }
    listen(SPEECH_LANG, value);
  };

  // No voice in this browser (for example Firefox): show nothing, typing still works.
  if (!supported) return null;

  const listening = status === "listening";
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={listening}
        className={
          listening
            ? "flex min-h-14 w-full items-center justify-center gap-3 rounded-lg border-2 border-teal bg-teal px-4 py-3 text-lg font-bold text-white"
            : "flex min-h-14 w-full items-center justify-center gap-3 rounded-lg border-2 border-teal bg-white px-4 py-3 text-lg font-bold text-teal"
        }
      >
        <MicIcon />
        {listening ? t("scan.voice_stop") : t("scan.voice_start")}
      </button>
      {listening && (
        <p role="status" aria-live="polite" className="flex items-center gap-2 text-base font-semibold">
          <span aria-hidden="true" className="inline-block h-3 w-3 animate-pulse rounded-full bg-prohibited" />
          {t("scan.voice_listening")}
        </p>
      )}
      {(status === "denied" || status === "no_speech" || status === "failed") && (
        <p role="alert" className="rounded-lg border border-amber bg-white p-3 text-base">
          {t(PROBLEM_KEY[status])}
        </p>
      )}
      <p className="text-base text-grey">{t("scan.voice_hint")}</p>
      <p className="text-base text-grey">{t("scan.voice_privacy")}</p>
    </div>
  );
}

function MicIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0" />
      <path d="M12 18v4" />
    </svg>
  );
}
