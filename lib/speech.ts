"use client";

/**
 * Shared Web Speech API helper for voice input (vendor catch drop, recipe
 * search). Works in Chromium, Edge and Safari; Firefox has no
 * SpeechRecognition, which callers detect via `isSpeechSupported()`.
 */

export function isSpeechSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "webkitSpeechRecognition" in window || "SpeechRecognition" in window
  );
}

export interface Recognizer {
  start(): void;
  stop(): void;
}

interface RecognizerEvents {
  onResult: (transcript: string) => void;
  onError?: (code?: string) => void;
  onEnd?: () => void;
}

export function createRecognizer(
  lang: string,
  { onResult, onError, onEnd }: RecognizerEvents,
): Recognizer | null {
  if (!isSpeechSupported()) return null;
  const Ctor =
    (window as unknown as Record<string, unknown>)["SpeechRecognition"] ??
    (window as unknown as Record<string, unknown>)["webkitSpeechRecognition"];
  const rec = new (Ctor as new () => {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: ((e: { error?: string }) => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
  })();

  rec.lang = lang;
  rec.interimResults = false;
  rec.continuous = false;

  rec.onresult = (e) => {
    const transcript = Array.from({ length: e.results.length }, (_, i) =>
      e.results[i][0].transcript,
    ).join(" ");
    onResult(transcript);
  };
  rec.onerror = (e) => onError?.(e.error);
  rec.onend = () => onEnd?.();

  return {
    start: () => rec.start(),
    stop: () => rec.stop(),
  };
}
