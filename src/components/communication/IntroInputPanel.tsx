"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, FileText, Loader2, Sparkles, AlertTriangle } from "lucide-react";
import { computeWordCount, computeFillerCount } from "@/lib/communication/metrics";
import type { CommunicationInputMode } from "@/lib/communication/types";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface IntroInputPanelProps {
  onSubmit: (payload: {
    transcript: string;
    inputMode: CommunicationInputMode;
    durationSec: number | null;
  }) => Promise<void>;
  isSubmitting: boolean;
  apiError: string | null;
}

export default function IntroInputPanel({
  onSubmit,
  isSubmitting,
  apiError,
}: IntroInputPanelProps) {
  const [inputMode, setInputMode] = useState<CommunicationInputMode>("text");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isRecordingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const supported = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    setSpeechSupported(supported);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionRef.current && isRecordingRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const stopRecording = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setInterimTranscript("");
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
  };

  const startRecording = () => {
    setVoiceError(null);
    setValidationError(null);

    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      setVoiceError(
        "Voice recognition is not supported in this browser. Please switch to Text mode."
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalChunk += piece + " ";
          } else {
            interimChunk += piece;
          }
        }
        if (finalChunk.trim()) {
          setTranscript((prev) => {
            const base = prev.trim();
            return base ? `${base} ${finalChunk.trim()}` : finalChunk.trim();
          });
        }
        setInterimTranscript(interimChunk);
      };

      recognition.onerror = (event) => {
        const msg =
          event.error === "not-allowed" || event.error === "service-not-allowed"
            ? "Microphone permission was denied. You can edit your partial transcript below or switch to Text mode."
            : `Voice recognition encountered an error (${event.error}). You can edit your transcript below.`;
        setVoiceError(msg);
        stopRecording();
      };

      recognition.onend = () => {
        if (isRecordingRef.current) {
          stopRecording();
        }
      };

      recognitionRef.current = recognition;
      isRecordingRef.current = true;
      setIsRecording(true);
      setElapsedSec(0);
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);

      recognition.start();
    } catch {
      setVoiceError(
        "Unable to start microphone recording. You can type or edit your transcript below."
      );
      stopRecording();
    }
  };

  const handleModeChange = (mode: CommunicationInputMode) => {
    if (isRecording) {
      stopRecording();
    }
    setInputMode(mode);
    setValidationError(null);
    setVoiceError(null);
  };

  const handleEvaluateClick = async () => {
    if (isRecording) {
      stopRecording();
    }
    const trimmed = transcript.trim();
    if (trimmed.length < 20) {
      setValidationError(
        "Please enter at least 20 characters before requesting feedback."
      );
      return;
    }
    if (trimmed.length > 5000) {
      setValidationError(
        "Transcript exceeds the 5000-character limit. Please shorten it slightly."
      );
      return;
    }
    setValidationError(null);
    await onSubmit({
      transcript: trimmed,
      inputMode,
      durationSec: inputMode === "voice" && elapsedSec > 0 ? elapsedSec : null,
    });
  };

  const wordCount = computeWordCount(transcript);
  const fillerCount = computeFillerCount(transcript);

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-border bg-base p-1">
          <button
            type="button"
            onClick={() => handleModeChange("text")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 min-h-[44px] text-sm font-semibold transition cursor-pointer ${
              inputMode === "text"
                ? "bg-accent text-on-accent shadow-xs"
                : "text-muted hover:text-primary"
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Text Mode</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange("voice")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 min-h-[44px] text-sm font-semibold transition cursor-pointer ${
              inputMode === "voice"
                ? "bg-accent text-on-accent shadow-xs"
                : "text-muted hover:text-primary"
            }`}
          >
            <Mic className="h-4 w-4" />
            <span>Voice Mode</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted">
          <span className="rounded-xl border border-border bg-base px-3 py-1.5">
            Words: <strong className="text-primary">{wordCount}</strong>
          </span>
          <span className="rounded-xl border border-border bg-base px-3 py-1.5">
            Fillers: <strong className="text-primary">{fillerCount}</strong>
          </span>
          {inputMode === "voice" && (
            <span className="rounded-xl border border-border bg-base px-3 py-1.5">
              Timer: <strong className="text-primary">{elapsedSec}s</strong>
            </span>
          )}
        </div>
      </div>

      {/* Voice Controls */}
      {inputMode === "voice" && (
        <div className="rounded-2xl border border-border bg-base p-4 space-y-3">
          {!speechSupported ? (
            <div className="flex items-start gap-2.5 text-sm text-warning">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
              <p>
                Your browser does not support Web Speech API voice recognition.
                Switch to <strong>Text Mode</strong> or type directly below.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="inline-flex items-center gap-2 rounded-2xl bg-accent px-5 min-h-[44px] text-sm font-semibold text-on-accent transition hover:bg-accent-hover cursor-pointer"
                >
                  <Mic className="h-4 w-4" />
                  <span>Start Recording</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 rounded-2xl bg-error px-5 min-h-[44px] text-sm font-semibold text-white transition hover:opacity-90 cursor-pointer"
                >
                  <MicOff className="h-4 w-4" />
                  <span>Stop Recording ({elapsedSec}s)</span>
                </button>
              )}

              <span className="text-xs text-muted">
                {isRecording
                  ? "Listening... speak naturally for ~60 seconds."
                  : "Click Start Recording, then review or edit your transcript before evaluating."}
              </span>
            </div>
          )}

          {interimTranscript && (
            <div className="rounded-xl border border-dashed border-accent/40 bg-accent/5 px-3.5 py-2 text-xs text-muted">
              <span className="font-semibold text-accent">Live interim: </span>
              {interimTranscript}
            </div>
          )}

          {voiceError && (
            <div className="rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
              {voiceError}
            </div>
          )}
        </div>
      )}

      {/* Editable Transcript Textarea */}
      <div>
        <label
          htmlFor="self-intro-transcript"
          className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted"
        >
          Your Self-Introduction Transcript (Editable)
        </label>
        <textarea
          id="self-intro-transcript"
          rows={6}
          value={transcript}
          onChange={(e) => {
            setTranscript(e.target.value);
            if (validationError) setValidationError(null);
          }}
          placeholder="Hello, my name is... I am a final-year Computer Science student..."
          className="w-full rounded-2xl border border-border bg-base px-4 py-3 text-sm text-primary placeholder:text-muted/60 outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
        />
        <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
          <span>Minimum 20 characters • Maximum 5000 characters</span>
          <span>{transcript.trim().length} / 5000</span>
        </div>
      </div>

      {/* Validation & API Errors */}
      {validationError && (
        <div
          role="alert"
          className="rounded-2xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          {validationError}
        </div>
      )}

      {apiError && (
        <div
          role="alert"
          className="rounded-2xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          {apiError}
        </div>
      )}

      {/* Evaluate Action */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleEvaluateClick}
          disabled={isSubmitting}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-accent px-6 min-h-[44px] text-sm font-semibold text-on-accent shadow-sm transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Evaluating...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Evaluate Introduction</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
