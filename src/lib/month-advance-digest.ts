/**
 * Narrate what changed when the demo clock jumps forward —
 * so the interview isn't just "new numbers appeared."
 */

import { safeSpendBreakdown } from "./calculations";
import { monthlyCashflow } from "./income";
import { riskReserveAvailable } from "./risk";
import type { AppState } from "./types";
import { formatLongDate, formatMoney } from "./utils";

export interface MonthAdvanceLine {
  id: string;
  label: string;
  before: number;
  after: number;
  /** money | per_day | score */
  format: "money" | "per_day" | "number";
  /** Short why-it-moved note for the demo */
  why?: string;
}

export interface MonthAdvanceDigest {
  months: number;
  fromDate: string;
  toDate: string;
  fromLabel: string;
  toLabel: string;
  yearBefore: number;
  yearAfter: number;
  lines: MonthAdvanceLine[];
  /** 2–4 spoken bullets for the interviewer */
  headlines: string[];
}

function snapshotFlow(state: AppState) {
  const flow = monthlyCashflow(
    state.user.incomeStreams ?? [],
    state.user.upcomingObligations
  );
  const riskEarmark = Math.min(
    riskReserveAvailable(state.risk),
    Math.max(0, state.user.riskReserveBalance)
  );
  const spend = safeSpendBreakdown({
    checkingBalance: state.user.checkingBalance,
    goalReserveBalance: state.user.goalReserveBalance,
    obligationsTotal: flow.netObligations,
    riskEarmark,
    goals: state.goals,
  });
  return {
    cashflow: flow.cashflow,
    liquidMonthly: flow.liquidMonthly,
    netObligations: flow.netObligations,
    checking: state.user.checkingBalance,
    goalReserve: state.user.goalReserveBalance,
    riskReserve: state.user.riskReserveBalance,
    freeToSpend: spend.free,
    burn: state.user.typicalDiscretionaryPerDay,
    year: state.user.collegeYear ?? 1,
  };
}

function deltaTone(before: number, after: number, higherIsBetter: boolean): "up" | "down" | "flat" {
  const d = after - before;
  if (Math.abs(d) < 1) return "flat";
  const improved = higherIsBetter ? d > 0 : d < 0;
  return improved ? "up" : "down";
}

export function buildMonthAdvanceDigest(
  before: AppState,
  after: AppState,
  months: number
): MonthAdvanceDigest {
  const a = snapshotFlow(before);
  const b = snapshotFlow(after);
  const monthsClamped = Math.max(1, months);

  const lines: MonthAdvanceLine[] = [
    {
      id: "cashflow",
      label: "Monthly cashflow",
      before: a.cashflow,
      after: b.cashflow,
      format: "money",
      why: "Income − protected bills (the red/green story)",
    },
    {
      id: "income",
      label: "Liquid income / mo",
      before: a.liquidMonthly,
      after: b.liquidMonthly,
      format: "money",
      why: "Job / family / refunds averaged into checking",
    },
    {
      id: "bills",
      label: "Net bills / mo",
      before: a.netObligations,
      after: b.netObligations,
      format: "money",
      why: "Dorm, meals, tuition after aid credits",
    },
    {
      id: "checking",
      label: "Checking",
      before: a.checking,
      after: b.checking,
      format: "money",
      why: "Paychecks in · bills · living spend · goal autosave",
    },
    {
      id: "goals",
      label: "Goal reserve",
      before: a.goalReserve,
      after: b.goalReserve,
      format: "money",
      why: "Installments + tip moves parked for wants",
    },
    {
      id: "risk",
      label: "Risk cushion",
      before: a.riskReserve,
      after: b.riskReserve,
      format: "money",
      why: "Shock buffer · unused $ can roll forward",
    },
    {
      id: "free",
      label: "Free to spend",
      before: a.freeToSpend,
      after: b.freeToSpend,
      format: "money",
      why: "What’s left after bills + earmarks",
    },
    {
      id: "burn",
      label: "Daily lifestyle burn",
      before: a.burn,
      after: b.burn,
      format: "per_day",
      why: "Habit tips cut this · quieter months spend less",
    },
  ];

  const headlines: string[] = [];

  if (a.year !== b.year) {
    const names = ["", "Frosh", "Soph", "Junior", "Senior"] as const;
    headlines.push(
      `College year: ${names[a.year]} → ${names[b.year]} — bills/housing may have stepped up.`
    );
  }

  const cfDelta = b.cashflow - a.cashflow;
  if (Math.abs(cfDelta) >= 1) {
    if (a.cashflow < 0 && b.cashflow >= 0) {
      headlines.push(
        `Cashflow flipped from red (${formatMoney(a.cashflow)}/mo) to solvent (${formatMoney(b.cashflow)}/mo).`
      );
    } else if (a.cashflow >= 0 && b.cashflow < 0) {
      headlines.push(
        `Cashflow slipped back into the red: ${formatMoney(a.cashflow)} → ${formatMoney(b.cashflow)}/mo.`
      );
    } else {
      const word = cfDelta > 0 ? "improved" : "tightened";
      headlines.push(
        `Monthly cashflow ${word}: ${formatMoney(a.cashflow)} → ${formatMoney(b.cashflow)}/mo.`
      );
    }
  } else {
    headlines.push(
      `Monthly cashflow held near ${formatMoney(b.cashflow)}/mo across the jump.`
    );
  }

  const checkDelta = b.checking - a.checking;
  if (Math.abs(checkDelta) >= 5) {
    headlines.push(
      checkDelta > 0
        ? `Checking up ${formatMoney(checkDelta)} after paychecks net of bills & living.`
        : `Checking down ${formatMoney(Math.abs(checkDelta))} — lifestyle + bills outpaced deposits.`
    );
  }

  if (Math.abs(b.burn - a.burn) >= 1) {
    headlines.push(
      `Daily burn ${a.burn} → ${b.burn}/day — accepted cut tips stick into the sim.`
    );
  }

  if (Math.abs(b.freeToSpend - a.freeToSpend) >= 10) {
    const tone = deltaTone(a.freeToSpend, b.freeToSpend, true);
    headlines.push(
      tone === "up"
        ? `Breathing room (free-to-spend) grew to ${formatMoney(b.freeToSpend)}.`
        : `Breathing room shrank to ${formatMoney(b.freeToSpend)}.`
    );
  }

  // Cap spoken bullets for the live demo
  const spoken = headlines.slice(0, 4);

  // Always show the core story rows — even when flat — so the demo
  // can narrate "held" vs "moved." Optional pots only when they moved.
  const alwaysShow = new Set([
    "cashflow",
    "income",
    "bills",
    "checking",
    "free",
    "burn",
  ]);
  const visible = lines.filter(
    (l) => alwaysShow.has(l.id) || Math.abs(l.after - l.before) >= 0.5
  );

  return {
    months: monthsClamped,
    fromDate: before.demoToday,
    toDate: after.demoToday,
    fromLabel: formatLongDate(before.demoToday),
    toLabel: formatLongDate(after.demoToday),
    yearBefore: a.year,
    yearAfter: b.year,
    lines: visible,
    headlines: spoken,
  };
}

export function formatDigestValue(
  value: number,
  format: MonthAdvanceLine["format"]
): string {
  if (format === "per_day") return `$${Math.round(value)}/day`;
  if (format === "number") return String(Math.round(value));
  return formatMoney(value);
}
