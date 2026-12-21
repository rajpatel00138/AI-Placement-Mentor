"use client";

import { useState } from "react";
import { Check, Copy, CheckCircle2, AlertCircle, Sparkles } from "lucide-react";
import type { CommunicationSessionRecord } from "@/lib/communication/types";

interface FeedbackViewProps {
  session: CommunicationSessionRecord;
}

export default function FeedbackView({ session }: FeedbackViewProps) {
  const [copied, setCopied] = useState(false);

  const scoreCards = [
    { label: "Overall", value: session.scores.overall },
    { label: "Structure", value: session.scores.structure },
    { label: "Clarity", value: session.scores.clarity },
    { label: "Relevance", value: session.scores.relevance },
    { label: "Confidence", value: session.scores.confidence },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(session.feedback.rewrite);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="space-y-6">
      {/* Rubric Scores */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {scoreCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border bg-surface p-4 shadow-sm"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-primary">
              {card.value}
              <span className="text-sm font-normal text-muted">/10</span>
            </p>
          </div>
        ))}
      </div>

      {/* Local Measurable Metrics */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Word Count
          </p>
          <p className="mt-1 text-xl font-bold text-primary">
            {session.wordCount}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Filler Words
          </p>
          <p className="mt-1 text-xl font-bold text-primary">
            {session.fillerCount}
          </p>
        </div>

        {session.inputMode === "voice" && session.wpm !== null && (
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm col-span-2 sm:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Speaking Pace
            </p>
            <p className="mt-1 text-xl font-bold text-primary">
              {session.wpm} <span className="text-xs font-normal text-muted">WPM</span>
            </p>
          </div>
        )}
      </div>

      {/* Strengths & Improvements */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center gap-2 text-success font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            <span>Strengths</span>
          </div>
          <ul className="mt-3 space-y-2 text-sm text-primary">
            {session.feedback.strengths.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-success shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center gap-2 text-warning font-semibold text-sm">
            <AlertCircle className="h-4 w-4" />
            <span>Improvements</span>
          </div>
          <ul className="mt-3 space-y-2 text-sm text-primary">
            {session.feedback.improvements.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-warning shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Polished Rewrite */}
      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-primary">
            <Sparkles className="h-4 w-4 text-accent" />
            <span>Polished 60-Second Rewrite</span>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-base px-3.5 min-h-[44px] text-xs font-semibold text-primary transition hover:bg-soft cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-accent" />
                <span>Copy Rewrite</span>
              </>
            )}
          </button>
        </div>

        <p className="rounded-2xl border border-border bg-base p-4 text-sm leading-relaxed text-primary">
          {session.feedback.rewrite}
        </p>
      </div>
    </div>
  );
}
