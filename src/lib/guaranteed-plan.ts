/**
 * Guaranteed goal plan — austere path that funds every kept goal on time
 * if she follows the burn cap (demo-model guarantee).
 */

import { remainingAmount } from "./calculations";
import {
  installmentDueThisMonth,
  monthsUntilGoalEnd,
} from "./goal-installments";
import { monthlyCashflow } from "./income";
import type { Goal, RiskState, UserProfile } from "./types";
import { formatMoney } from "./utils";

export type GoalPlanMode = "unset" | "flexible" | "guaranteed";

export interface GuaranteedPlanLine {
  goalId: string;
  name: string;
  remaining: number;
  monthsLeft: number;
  installmentDue: number;
  deadline: string;
  /** Hits target under austere / guaranteed burn */
  onTrack: boolean;
}

export interface GuaranteedPlan {
  /** Full active stack can hit dates if burn ≤ maxBurnDaily */
  guaranteeable: boolean;
  maxLifestyleMonthly: number;
  maxBurnDaily: number;
  monthlyInstallments: number;
  riskBudget: number;
  cashflowAfterBills: number;
  lines: GuaranteedPlanLine[];
  /** Spoken one-liner for the chooser / card */
  headline: string;
  detail: string;
}

/**
 * Concrete spending plan: income − bills − risk − goal installments = lifestyle cap.
 * If installments don't fit even at $0 lifestyle, the stack isn't guaranteeable.
 */
export function buildGuaranteedPlan(input: {
  user: UserProfile;
  goals: Goal[];
  risk: RiskState;
  demoToday: string;
}): GuaranteedPlan {
  const active = input.goals
    .filter((g) => !g.purchased && !g.isSolvencyGoal)
    .sort((a, b) => a.priority - b.priority);

  const flow = monthlyCashflow(
    input.user.incomeStreams ?? [],
    input.user.upcomingObligations
  );
  const riskBudget = input.risk.monthlyBudget;

  const lines: GuaranteedPlanLine[] = active.map((g) => {
    const remaining = remainingAmount(g.fundedAmount, g.targetPrice);
    const monthsLeft = monthsUntilGoalEnd(input.demoToday, g);
    const installmentDue = installmentDueThisMonth(input.demoToday, g);
    const deadline = g.optionalTargetDate || g.projectedPurchaseDate;
    return {
      goalId: g.id,
      name: g.name,
      remaining,
      monthsLeft,
      installmentDue,
      deadline,
      onTrack: false,
    };
  });

  const monthlyInstallments = lines.reduce((s, l) => s + l.installmentDue, 0);
  const roomForLifestyle = Math.max(
    0,
    Math.round(flow.cashflow - riskBudget - monthlyInstallments)
  );
  const maxBurnDaily = Math.max(0, Math.floor(roomForLifestyle / 22));

  // Guaranteeable if cashflow covers bills+risk+installments (lifestyle ≥ 0)
  // and every goal has a finite installment plan (monthsLeft > 0 or already funded)
  const fitsMonthly =
    flow.cashflow - riskBudget >= monthlyInstallments - 1;
  const allDated = lines.every(
    (l) => l.remaining <= 0 || l.monthsLeft >= 1
  );
  const guaranteeable =
    active.length > 0 && fitsMonthly && allDated && monthlyInstallments > 0
      ? true
      : active.length === 0
        ? true
        : fitsMonthly && allDated;

  // Mark on-track under this cap (installment covered by construction if fitsMonthly)
  for (const line of lines) {
    line.onTrack = guaranteeable && (line.remaining <= 0 || line.installmentDue >= 0);
    if (!fitsMonthly) line.onTrack = false;
    else if (line.remaining > 0 && line.monthsLeft < 1) line.onTrack = false;
    else line.onTrack = fitsMonthly;
  }

  let headline: string;
  let detail: string;
  if (active.length === 0) {
    headline = "No active lifestyle goals";
    detail = "Add a want — then Closer can lock a guaranteed spend plan.";
  } else if (guaranteeable) {
    headline = "Guaranteed if you follow this burn";
    detail = `Keep lifestyle ≤ ${formatMoney(roomForLifestyle)}/mo (≈ $${maxBurnDaily}/day). Pay ${formatMoney(monthlyInstallments)}/mo across ${active.length} goals. Risk cushion ${formatMoney(riskBudget)}/mo stays reserved.`;
  } else {
    headline = "Can't guarantee this stack yet";
    detail = `Plans want ${formatMoney(monthlyInstallments)}/mo but only ~${formatMoney(Math.max(0, flow.cashflow - riskBudget))}/mo is left after bills + risk. Use Flexible mode to slide/drop goals first — then lock a guarantee.`;
  }

  return {
    guaranteeable,
    maxLifestyleMonthly: roomForLifestyle,
    maxBurnDaily,
    monthlyInstallments,
    riskBudget,
    cashflowAfterBills: flow.cashflow,
    lines,
    headline,
    detail,
  };
}

/** Apply guaranteed burn + autosave pace onto the user profile. */
export function applyGuaranteedPlanToUser(
  user: UserProfile,
  plan: GuaranteedPlan
): UserProfile {
  if (!plan.guaranteeable) return user;
  const installmentDaily = Math.max(
    2,
    Math.ceil(plan.monthlyInstallments / 30)
  );
  return {
    ...user,
    typicalDiscretionaryPerDay: Math.max(8, plan.maxBurnDaily),
    dailyContributionRate: Math.max(
      user.dailyContributionRate,
      installmentDaily
    ),
  };
}

/** Whether this session should see the Goals plan chooser (Maya-style stacks). */
export function shouldOfferGoalPlanChooser(input: {
  personaId?: string;
  goals: Goal[];
  goalPlanMode?: GoalPlanMode | null;
  /** Jordan solvency lock */
  solvencyLocked?: boolean;
}): boolean {
  if (input.goalPlanMode && input.goalPlanMode !== "unset") return false;
  if (input.solvencyLocked) return false;
  if (input.personaId === "jordan") return false;
  const lifestyle = input.goals.filter(
    (g) => !g.purchased && !g.isSolvencyGoal
  );
  return lifestyle.length >= 2;
}
