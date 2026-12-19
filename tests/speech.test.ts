import { describe, expect, it } from "vitest";
import {
  SPEECH_LANG,
  SPEECH_LANG_FALLBACK,
  classifySpeechError,
  getSpeechRecognition,
  joinTranscript,
  transcriptFrom,
  type SpeechRecognitionConstructor,
} from "@/lib/speech";

const result = (transcript: string) => ({ length: 1, 0: { transcript } });

describe("joinTranscript", () => {
  it("puts the spoken words into an empty box as they are", () => {
    expect(joinTranscript("", "they asked me for 500 naira", 2000)).toBe("they asked me for 500 naira");
  });

  it("adds one space after text that was already typed", () => {
    expect(joinTranscript("At the market.", "They wanted 500 naira", 2000)).toBe(
      "At the market. They wanted 500 naira",
    );
  });

  it("does not double the space when the box already ends in one", () => {
    expect(joinTranscript("At the market. ", "They wanted 500 naira", 2000)).toBe(
      "At the market. They wanted 500 naira",
    );
    expect(joinTranscript("At the market.\n", "They wanted 500 naira", 2000)).toBe(
      "At the market.\nThey wanted 500 naira",
    );
  });

  it("tidies the spacing the browser gives back", () => {
    expect(joinTranscript("", "  no   receipt \n given ", 2000)).toBe("no receipt given");
  });

  it("keeps the typed text when nothing was heard", () => {
    expect(joinTranscript("typed", "", 2000)).toBe("typed");
    expect(joinTranscript("typed", "   ", 2000)).toBe("typed");
  });

  it("never goes over the limit", () => {
    const base = "a".repeat(1995);
    const out = joinTranscript(base, "bbbbbbbbbb", 2000);
    expect(out).toHaveLength(2000);
    expect(out.startsWith(base)).toBe(true);
    expect(joinTranscript("", "x".repeat(5000), 2000)).toHaveLength(2000);
  });

  it("gives the same answer when called again with the same base (interim results)", () => {
    const base = "Before. ";
    expect(joinTranscript(base, "they", 2000)).toBe("Before. they");
    expect(joinTranscript(base, "they asked", 2000)).toBe("Before. they asked");
    expect(joinTranscript(base, "they asked for money", 2000)).toBe("Before. they asked for money");
  });
});

describe("transcriptFrom", () => {
  it("joins every result of one listening round", () => {
    expect(transcriptFrom([result("they asked "), result("for money")])).toBe("they asked for money");
  });

  it("skips empty results and handles no results", () => {
    expect(transcriptFrom([{ length: 0 }, result("hello")])).toBe("hello");
    expect(transcriptFrom([])).toBe("");
  });
});

describe("classifySpeechError", () => {
  it("ignores our own abort", () => {
    expect(classifySpeechError("aborted")).toEqual({ kind: "ignore" });
  });

  it("retries once with US English when Nigerian English is refused", () => {
    expect(classifySpeechError("language-not-supported")).toEqual({ kind: "retry_us_english" });
    expect(SPEECH_LANG).toBe("en-NG");
    expect(SPEECH_LANG_FALLBACK).toBe("en-US");
  });

  it("maps a blocked microphone, silence and everything else", () => {
    expect(classifySpeechError("not-allowed")).toEqual({ kind: "problem", problem: "denied" });
    expect(classifySpeechError("service-not-allowed")).toEqual({ kind: "problem", problem: "denied" });
    expect(classifySpeechError("no-speech")).toEqual({ kind: "problem", problem: "no_speech" });
    expect(classifySpeechError("network")).toEqual({ kind: "problem", problem: "failed" });
    expect(classifySpeechError("audio-capture")).toEqual({ kind: "problem", problem: "failed" });
    expect(classifySpeechError("something-new")).toEqual({ kind: "problem", problem: "failed" });
  });
});

describe("getSpeechRecognition", () => {
  const Fake = class {} as unknown as SpeechRecognitionConstructor;
  const Prefixed = class {} as unknown as SpeechRecognitionConstructor;

  it("finds the standard name, then the webkit name", () => {
    expect(getSpeechRecognition({ SpeechRecognition: Fake })).toBe(Fake);
    expect(getSpeechRecognition({ webkitSpeechRecognition: Prefixed })).toBe(Prefixed);
    expect(getSpeechRecognition({ SpeechRecognition: Fake, webkitSpeechRecognition: Prefixed })).toBe(Fake);
  });

  it("returns null where the browser has none, or there is no window", () => {
    expect(getSpeechRecognition({})).toBeNull();
    expect(getSpeechRecognition(undefined)).toBeNull();
  });
});
