// Voice input helpers (English only). Pure module: safe in the browser and in tests.
//
// The browser's own speech recognition does the listening. We never record,
// keep or send the sound ourselves, so there is no server route and no key.

/** The browser's English setting for Nigeria. If it is refused we retry with US English. */
export const SPEECH_LANG = "en-NG";
export const SPEECH_LANG_FALLBACK = "en-US";

// The parts of the Web Speech API we use. TypeScript's DOM types do not include it.
export interface SpeechAlternativeLike {
  readonly transcript: string;
}
export interface SpeechResultLike {
  readonly length: number;
  readonly [index: number]: SpeechAlternativeLike;
}
export interface SpeechEventLike {
  readonly results: ArrayLike<SpeechResultLike>;
}
export interface SpeechErrorLike {
  readonly error: string;
}
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: ((event: SpeechErrorLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

/** The browser's speech recognition, or null where it does not exist (for example Firefox). */
export function getSpeechRecognition(win: object | undefined): SpeechRecognitionConstructor | null {
  if (!win) return null;
  const w = win as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** All the words heard so far in this listening round, as one string. */
export function transcriptFrom(results: ArrayLike<SpeechResultLike>): string {
  let spoken = "";
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result && result.length > 0) spoken += result[0].transcript;
  }
  return spoken;
}

/**
 * Put the spoken words after what was already in the box, with one space between,
 * and never go over `maxChars`. The user can still edit the result before sending.
 */
export function joinTranscript(base: string, spoken: string, maxChars: number): string {
  const words = spoken.replace(/\s+/g, " ").trim();
  if (words === "") return base;
  const separator = base === "" || /\s$/.test(base) ? "" : " ";
  return (base + separator + words).slice(0, maxChars);
}

export type SpeechProblem = "denied" | "no_speech" | "failed";

export type SpeechErrorAction =
  | { kind: "ignore" }
  | { kind: "retry_us_english" }
  | { kind: "problem"; problem: SpeechProblem };

/** What to do about an error code from the browser. "aborted" is us stopping on purpose. */
export function classifySpeechError(code: string): SpeechErrorAction {
  switch (code) {
    case "aborted":
      return { kind: "ignore" };
    case "language-not-supported":
      return { kind: "retry_us_english" };
    case "not-allowed":
    case "service-not-allowed":
      return { kind: "problem", problem: "denied" };
    case "no-speech":
      return { kind: "problem", problem: "no_speech" };
    default:
      // network, audio-capture, bad-grammar and anything new.
      return { kind: "problem", problem: "failed" };
  }
}
