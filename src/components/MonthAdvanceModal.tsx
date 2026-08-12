"use client";

import { ArrowDownRight, ArrowUpRight, Minus, X } from "lucide-react";
import { Button } from "./ui/button";
import {
  formatDigestValue,
  type MonthAdvanceDigest,
  type MonthAdvanceLine,
} from "@/lib/month-advance-digest";
import { cn, formatMoney } from "@/lib/utils";

function DeltaIcon({ before, after, higherIsBetter }: {
  before: number;
  after: number;
  higherIsBetter: boolean;
}) {
  const d = after - before;
  if (Math.abs(d) < 0.5) {
    return <Minus className="h-3.5 w-3.5 text-[var(--muted)]" />;
  }
  const good = higherIsBetter ? d > 0 : d < 0;
  if (d > 0) {
    return (
      <ArrowUpRight
        className={cn("h-3.5 w-3.5", good ? "text-emerald-600" : "text-rose-600")}
      />
    );
  }
  return (
    <ArrowDownRight
      className={cn("h-3.5 w-3.5", good ? "text-emerald-600" : "text-rose-600")}
    />
  );
}

function higherIsBetterFor(id: string): boolean {
  return id !== "bills" && id !== "burn";
}

function LineRow({ line }: { line: MonthAdvanceLine }) {
  const d = line.after - line.before;
  const better = higherIsBetterFor(line.id);
  return (
    <li className="rounded-2xl bg-black/[0.03] px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{line.label}</p>
          {line.why && (
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted)]">
              {line.why}
            </p>
          )}
        </div>
        <DeltaIcon before={line.before} after={line.after} higherIsBetter={better} />
      </div>
      <p className="mt-1.5 font-mono text-sm tabular-nums">
        <span className="text-[var(--muted)]">
          {formatDigestValue(line.before, line.format)}
        </span>
        <span className="mx-1.5 text-[var(--muted)]">→</span>
        <span className="font-semibold text-foreground">
          {formatDigestValue(line.after, line.format)}
        </span>
        {Math.abs(d) >= 0.5 && (
          <span
            className={cn(
              "ml-2 text-[11px] font-semibold",
              (better ? d > 0 : d < 0) ? "text-emerald-700" : "text-rose-700"
            )}
          >
            {d > 0 ? "+" : ""}
            {line.format === "per_day"
              ? `${Math.round(d)}/day`
              : formatMoney(d)}
          </span>
        )}
      </p>
    </li>
  );
}

interface MonthAdvanceModalProps {
  digest: MonthAdvanceDigest | null;
  onClose: () => void;
}

/**
 * Demo-only narration after Master Key time advance.
 * Explains cashflow moves so the room isn’t left staring at new numbers.
 */
export function MonthAdvanceModal({ digest, onClose }: MonthAdvanceModalProps) {
  if (!digest) return null;

  const monthWord =
    digest.months === 1 ? "1 month" : `${digest.months} months`;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/45 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="month-advance-title"
      onClick={onClose}
    >
      <div
        className="animate-soft-in max-h-[min(90vh,640px)] w-full max-w-[420px] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700">
              Demo · time advance
            </p>
            <h2
              id="month-advance-title"
              className="font-display text-2xl font-semibold tracking-tight"
            >
              What changed
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Fast-forwarded {monthWord}
              <span className="mx-1">·</span>
              {digest.fromLabel}
              <span className="mx-1">→</span>
              {digest.toLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[var(--muted)] hover:bg-black/5"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ul className="mb-4 space-y-2 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-3 py-3">
          {digest.headlines.map((h) => (
            <li
              key={h}
              className="text-sm leading-snug text-amber-950 before:mr-2 before:font-bold before:content-['·']"
            >
              {h}
            </li>
          ))}
        </ul>

        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
          Cashflow ledger
        </p>
        <ul className="space-y-2">
          {digest.lines.map((line) => (
            <LineRow key={line.id} line={line} />
          ))}
        </ul>

        <Button size="full" className="mt-5" onClick={onClose}>
          Got it — continue demo
        </Button>
      </div>
    </div>
  );
}
