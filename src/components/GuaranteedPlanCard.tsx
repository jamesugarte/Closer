"use client";

import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { GuaranteedPlan } from "@/lib/guaranteed-plan";
import { cn, formatLongDate, formatMoney } from "@/lib/utils";

interface GuaranteedPlanCardProps {
  plan: GuaranteedPlan;
  active: boolean;
}

export function GuaranteedPlanCard({ plan, active }: GuaranteedPlanCardProps) {
  if (!active) return null;

  return (
    <Card
      className={cn(
        "space-y-3 ring-2",
        plan.guaranteeable ? "ring-emerald-400/50" : "ring-amber-400/50"
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800/70">
            Guaranteed plan · on
          </p>
          <h2 className="font-display text-lg font-semibold leading-tight">
            {plan.headline}
          </h2>
          <p className="mt-1 text-sm leading-snug text-foreground/85">
            {plan.detail}
          </p>
        </div>
      </div>

      {plan.guaranteeable && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-black/[0.03] px-2 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Burn cap
            </p>
            <p className="font-display text-base font-semibold tabular-nums">
              ${plan.maxBurnDaily}/day
            </p>
          </div>
          <div className="rounded-xl bg-black/[0.03] px-2 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Goals / mo
            </p>
            <p className="font-display text-base font-semibold tabular-nums">
              {formatMoney(plan.monthlyInstallments)}
            </p>
          </div>
          <div className="rounded-xl bg-black/[0.03] px-2 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Risk
            </p>
            <p className="font-display text-base font-semibold tabular-nums">
              {formatMoney(plan.riskBudget)}
            </p>
          </div>
        </div>
      )}

      <ul className="space-y-1.5">
        {plan.lines.map((l) => (
          <li
            key={l.goalId}
            className="flex items-baseline justify-between gap-2 rounded-xl bg-black/[0.03] px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{l.name}</p>
              <p className="text-[11px] text-[var(--muted)]">
                by {formatLongDate(l.deadline)}
              </p>
            </div>
            <p className="shrink-0 tabular-nums font-semibold">
              {formatMoney(l.installmentDue)}
              <span className="text-[11px] font-medium text-[var(--muted)]">
                /mo
              </span>
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
