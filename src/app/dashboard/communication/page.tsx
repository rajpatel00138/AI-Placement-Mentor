"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Mic, Sparkles } from "lucide-react";
import SessionHistoryList from "@/components/communication/SessionHistoryList";
import type { CommunicationSessionRecord } from "@/lib/communication/types";

export default function CommunicationLabPage() {
  const [sessions, setSessions] = useState<CommunicationSessionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/communication/sessions");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || "Failed to load session history.");
      }
      setSessions(Array.isArray(json.sessions) ? json.sessions : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load session history."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  return (
    <div className="space-y-6 px-4 sm:px-0 pb-10 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-sm space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Communication Lab</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-primary">
          Placement Communication Practice
        </h1>
        <p className="text-sm text-muted max-w-2xl">
          Practice clear, structured spoken and written responses with instant AI
          rubric scoring and local filler-word and pace metrics.
        </p>
      </div>

      {/* MVP Module Card: Self-Introduction Practice */}
      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl border border-accent/30 bg-accent/10 p-3 text-accent shrink-0">
            <Mic className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-primary">
              Self-Introduction Practice
            </h2>
            <p className="text-sm text-muted">
              Deliver a 60-second introduction via Text or Voice and get
              structured rubric scores, filler counts, and a polished rewrite.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/communication/self-intro"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 min-h-[44px] text-sm font-semibold text-on-accent shadow-sm transition hover:bg-accent-hover shrink-0"
        >
          <span>Start Practice</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* History & Progress Chart */}
      <SessionHistoryList
        sessions={sessions}
        isLoading={isLoading}
        error={error}
        onRetry={loadSessions}
      />
    </div>
  );
}
