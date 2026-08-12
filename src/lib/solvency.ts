/**
 * Solvency — Jordan's first "goal": income covers protected bills.
 * No loan required when earn tips can close the hole.
 */

import { monthlyCashflow } from "./income";
import type { Goal, UserProfile } from "./types";

export const SOLVENCY_GOAL_ID = "goal-solvency";

export function isSolvencyGoal(goal: Goal | undefined | null): boolean {
  return Boolean(goal?.isSolvencyGoal);
}

export function isFinanciallySolvent(user: UserProfile): boolean {
  const flow = monthlyCashflow(
    user.incomeStreams ?? [],
    user.upcomingObligations
  );
  return flow.cashflow >= 0;
}

/** 0–100: liquid income as a share of net bills (capped). */
export function solvencyCoveragePct(user: UserProfile): number {
  const flow = monthlyCashflow(
    user.incomeStreams ?? [],
    user.upcomingObligations
  );
  if (flow.netObligations <= 0) return 100;
  if (flow.cashflow >= 0) return 100;
  return Math.max(
    0,
    Math.min(99, Math.round((flow.liquidMonthly / flow.netObligations) * 100))
  );
}

/** Remaining monthly hole (0 when solvent). */
export function solvencyHoleMonthly(user: UserProfile): number {
  const flow = monthlyCashflow(
    user.incomeStreams ?? [],
    user.upcomingObligations
  );
  return Math.max(0, Math.round(-flow.cashflow));
}

/**
 * Sync solvency goal funding to live income coverage; complete when solvent.
 */
export function syncSolvencyGoal(
  goals: Goal[],
  user: UserProfile
): Goal[] {
  const solvent = isFinanciallySolvent(user);
  const pct = solvencyCoveragePct(user);
  return goals.map((g) => {
    if (!g.isSolvencyGoal) return g;
    if (g.purchased && g.completed) return g;
    const target = Math.max(100, g.targetPrice);
    const funded = solvent ? target : Math.round((pct / 100) * target);
    return {
      ...g,
      targetPrice: target,
      fundedAmount: funded,
      completed: solvent,
      purchased: solvent,
      projectedPurchaseDate: solvent
        ? g.projectedPurchaseDate
        : g.projectedPurchaseDate,
    };
  });
}

/** Tips that improve runway via habit — not by filling a goal pot. */
export function tipAppliesAsHabitBurn(
  goalId: string,
  goals: Goal[]
): boolean {
  if (goalId === "__income__" || goalId === "__runway__") return true;
  const g = goals.find((x) => x.id === goalId);
  if (!g || g.purchased) return true;
  return Boolean(g.isSolvencyGoal);
}

/** New lifestyle goals stay locked until the books clear. */
export function canCreateLifestyleGoals(
  user: UserProfile,
  goals: Goal[]
): boolean {
  if (isFinanciallySolvent(user)) return true;
  const solvency = goals.find((g) => g.isSolvencyGoal && !g.purchased);
  // If she's still chasing solvency, block new wants
  if (solvency) return false;
  return true;
}

