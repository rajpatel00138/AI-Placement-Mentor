"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import IntroInputPanel from "@/components/communication/IntroInputPanel";
import FeedbackView from "@/components/communication/FeedbackView";
import type {
  CommunicationInputMode,
  CommunicationSessionRecord,
} from "@/lib/communication/types";

export default function SelfIntroPracticePage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [resultSession, setResultSession] =
    useState<CommunicationSessionRecord | null>(null);

  const handleSubmit = async (payload: {
    transcript: string;
    inputMode: CommunicationInputMode;
    durationSec: number | null;
  }) => {
    setIsSubmitting(true);
    setApiError(null);
    try {
      const res = await fetch("/api/communication/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.session) {
        throw new Error(json?.error || "Evaluation failed, please try again.");
      }
      setResultSession(json.session as CommunicationSessionRecord);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Evaluation failed, please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 px-4 sm:px-0 pb-10 max-w-full overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/communication"
          className="inline-flex items-center gap-2 rounded-2xl border border-border bg-surface px-4 min-h-[44px] text-sm font-semibold text-primary transition hover:bg-soft"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Communication Lab</span>
        </Link>
      </div>

      {/* Prompt Card */}
      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Self-Introduction Practice</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-primary">
          60-Second Self-Introduction
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed">
          Introduce yourself in about 60 seconds: name, education, key skills or
          projects, and what you are looking for.
        </p>
      </div>

      <IntroInputPanel
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        apiError={apiError}
      />

      {resultSession && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-primary">
            Evaluation Feedback
          </h2>
          <FeedbackView session={resultSession} />
        </div>
      )}
    </div>
  );
}
