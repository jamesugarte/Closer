"use client";

import { Check, Scale, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { GuaranteedPlan } from "@/lib/guaranteed-plan";
import { formatMoney } from "@/lib/utils";

interface GoalPlanChooserProps {
  plan: GuaranteedPlan;
  onChooseFlexible: () => void;
  onChooseGuaranteed: () => void;
}

/**
 * First visit to Goals (Maya): pick Flexible tips vs Guaranteed plan.
 */
export function GoalPlanChooser({
  plan,
  onChooseFlexible,
  onChooseGuaranteed,
}: GoalPlanChooserProps) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-black/45 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-plan-chooser-title"
    >
      <div className="animate-soft-in max-h-[min(92vh,680px)] w-full max-w-[440px] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
          Goals · choose your path
        </p>
        <h2
          id="goal-plan-chooser-title"
          className="mt-1 font-display text-2xl font-semibold tracking-tight"
        >
          How should Closer coach you?
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          You can switch later — this sets the default for tips vs a locked
          spend plan.
        </p>

        <div className="mt-4 space-y-3">
          <Card className="space-y-3 border-[var(--accent)]/25 bg-[var(--accent-soft)]/40">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white">
                <Scale className="h-5 w-5 text-[var(--accent-deep)]" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold">
                  Flexible · tips & trade-offs
                </p>
                <p className="mt-1 text-sm leading-snug text-foreground/85">
                  Keep your goals. Accept or skip recommendations. When the
                  stack goes red, Closer offers slides and cuts — you choose.
                </p>
              </div>
            </div>
            <Button size="full" variant="secondary" onClick={onChooseFlexible}>
              Use flexible coaching
            </Button>
          </Card>

          <Card className="space-y-3 border-emerald-300/80 bg-emerald-50/90">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white">
                <ShieldCheck className="h-5 w-5 text-emerald-700" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold text-emerald-950">
                  Guaranteed · locked spend plan
                </p>
                <p className="mt-1 text-sm leading-snug text-emerald-950/85">
                  {plan.guaranteeable
                    ? plan.detail
                    : "If the full stack can’t be guaranteed, Closer will say so — trim with Flexible first, then lock."}
                </p>
                {plan.guaranteeable && (
                  <ul className="mt-2 space-y-1 text-sm text-emerald-950/90">
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" />
                      Lifestyle ≤ {formatMoney(plan.maxLifestyleMonthly)}/mo (≈ $
                      {plan.maxBurnDaily}/day)
                    </li>
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" />
                      Goal payments {formatMoney(plan.monthlyInstallments)}/mo
                    </li>
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" />
                      Demo guarantee under this plan’s assumptions
                    </li>
                  </ul>
                )}
              </div>
            </div>
            <Button
              size="full"
              onClick={onChooseGuaranteed}
              disabled={!plan.guaranteeable}
            >
              {plan.guaranteeable
                ? "Lock guaranteed plan"
                : "Stack not guaranteeable yet"}
            </Button>
            {!plan.guaranteeable && (
              <p className="text-xs leading-snug text-emerald-900/75">
                {plan.detail}
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
