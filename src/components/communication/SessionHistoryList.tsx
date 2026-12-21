"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Calendar, Mic, FileText, AlertTriangle, RefreshCw } from "lucide-react";
import type { CommunicationSessionRecord } from "@/lib/communication/types";

interface SessionHistoryListProps {
  sessions: CommunicationSessionRecord[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}

export default function SessionHistoryList({
  sessions,
  isLoading,
  error,
  onRetry,
}: SessionHistoryListProps) {
  if (isLoading) {
    return (
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm space-y-3">
        <div className="h-5 w-40 rounded-lg bg-soft animate-pulse" />
        <div className="h-14 w-full rounded-2xl bg-soft/60 animate-pulse" />
        <div className="h-14 w-full rounded-2xl bg-soft/60 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-error/30 bg-error/10 p-5 text-error flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-xl border border-error/40 bg-surface px-4 min-h-[44px] text-xs font-semibold text-error hover:bg-error/10 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-surface p-8 text-center shadow-sm">
        <p className="text-base font-semibold text-primary">
          No practice sessions yet
        </p>
        <p className="mt-1 text-sm text-muted">
          Complete your first 60-second self-introduction to see scores and
          progress over time.
        </p>
      </div>
    );
  }

  const chartData = [...sessions]
    .reverse()
    .map((s, idx) => ({
      label: `#${idx + 1}`,
      overall: s.scores?.overall ?? 0,
      date: new Date(s.createdAt).toLocaleDateString([], {
        month: "short",
        day: "numeric",
      }),
    }));

  return (
    <div className="space-y-6">
      {sessions.length >= 2 && (
        <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-sm">
          <h3 className="text-base font-bold text-primary">
            Overall Score Progress
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Track how your self-introduction score improves across sessions
          </p>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="overall"
                  stroke="#3368A0"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-3">
        <h3 className="text-base font-bold text-primary">
          Session History ({sessions.length})
        </h3>

        <div className="divide-y divide-border">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="py-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                  {s.inputMode === "voice" ? (
                    <Mic className="h-3.5 w-3.5 text-accent shrink-0" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-accent shrink-0" />
                  )}
                  <span className="uppercase">{s.inputMode}</span>
                  <span className="text-muted">•</span>
                  <span className="inline-flex items-center gap-1 text-muted font-normal">
                    <Calendar className="h-3 w-3" />
                    {new Date(s.createdAt).toLocaleDateString([], {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <p className="text-xs text-muted truncate max-w-md">
                  {s.transcript}
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
                <span className="rounded-xl border border-border bg-base px-2.5 py-1 text-muted">
                  Fillers: <strong className="text-primary">{s.fillerCount}</strong>
                </span>
                <span className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-1 text-accent">
                  Overall: {s.scores?.overall ?? 0}/10
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
