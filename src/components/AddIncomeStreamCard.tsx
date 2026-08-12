"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApp } from "@/context/AppContext";
import { cadenceLabel, monthlyFromStream } from "@/lib/income";
import type { IncomeStream } from "@/lib/types";
import { formatMoney } from "@/lib/utils";

const inputCls =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 text-sm outline-none ring-[var(--ring)] focus:ring-2";

type RecurringCadence = Exclude<IncomeStream["cadence"], "one_time">;

/**
 * Cashflow-tab escape hatch: add recurring income without accepting a tip.
 * Useful for live demos when recommendations alone aren’t the story.
 */
export function AddIncomeStreamCard() {
  const { state, addIncomeStream } = useApp();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [cadence, setCadence] = useState<RecurringCadence>("biweekly");
  const [landsInChecking, setLandsInChecking] = useState(true);
  const [source, setSource] = useState("");
  const [justAdded, setJustAdded] = useState<string | null>(null);

  const amountNum = Number(amount) || 0;
  const previewMonthly =
    amountNum > 0
      ? monthlyFromStream({
          id: "preview",
          label: label || "Preview",
          amount: amountNum,
          cadence,
          source: "preview",
          landsInChecking,
        })
      : 0;

  function resetForm() {
    setLabel("");
    setAmount("");
    setCadence("biweekly");
    setLandsInChecking(true);
    setSource("");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || amountNum <= 0) return;
    addIncomeStream({
      label: label.trim(),
      amount: amountNum,
      cadence,
      landsInChecking,
      source: source.trim() || undefined,
    });
    setJustAdded(label.trim());
    resetForm();
    setOpen(false);
  }

  const streams = state.user.incomeStreams ?? [];

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Income streams
          </p>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Recurring income
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Beyond tips — log a job, side hustle, or family support yourself.
          </p>
        </div>
        {!open && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setJustAdded(null);
              setOpen(true);
            }}
            aria-label="Add income stream"
          >
            <Plus className="h-4 w-4" />
            Add
          </Button>
        )}
      </div>

      {justAdded && !open && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Added <span className="font-semibold">{justAdded}</span> — cashflow
          updated.
        </p>
      )}

      <ul className="space-y-1.5">
        {streams.map((s) => (
          <li
            key={s.id}
            className="flex items-baseline justify-between gap-2 rounded-xl bg-black/[0.03] px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{s.label}</p>
              <p className="text-[11px] text-[var(--muted)]">
                {cadenceLabel(s.cadence)}
                {s.landsInChecking ? "" : " · bill credit"}
              </p>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="font-semibold">{formatMoney(s.amount)}</p>
              <p className="text-[11px] text-[var(--muted)]">
                ≈ {formatMoney(monthlyFromStream(s))}/mo
              </p>
            </div>
          </li>
        ))}
        {streams.length === 0 && (
          <li className="text-sm text-[var(--muted)]">No streams yet.</li>
        )}
      </ul>

      {open && (
        <form onSubmit={handleSubmit} className="space-y-3 border-t border-black/5 pt-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Label
            </span>
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Dining hall weekend shift"
              className={inputCls}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Amount
              </span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]">
                  $
                </span>
                <input
                  required
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) =>
                    setAmount(e.target.value.replace(/[^0-9.]/g, ""))
                  }
                  placeholder="200"
                  className={`${inputCls} pl-7`}
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Cadence
              </span>
              <select
                value={cadence}
                onChange={(e) =>
                  setCadence(e.target.value as RecurringCadence)
                }
                className={inputCls}
              >
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
                <option value="semester">Semester</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Lands in
              </span>
              <select
                value={landsInChecking ? "checking" : "credit"}
                onChange={(e) =>
                  setLandsInChecking(e.target.value === "checking")
                }
                className={inputCls}
              >
                <option value="checking">Checking</option>
                <option value="credit">Bill credit</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Source
              </span>
              <input
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Direct deposit"
                className={inputCls}
              />
            </label>
          </div>

          {previewMonthly > 0 && (
            <p className="text-sm text-[var(--muted)]">
              Adds ≈{" "}
              <span className="font-semibold text-foreground">
                {formatMoney(previewMonthly)}/mo
              </span>{" "}
              to {landsInChecking ? "liquid income" : "bill credits"}.
            </p>
          )}

          <div className="flex gap-2">
            <Button type="submit" size="full" disabled={!label.trim() || amountNum <= 0}>
              Add stream
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="full"
            onClick={() => {
              resetForm();
              setOpen(false);
            }}
          >
            Cancel
          </Button>
        </form>
      )}
    </Card>
  );
}
