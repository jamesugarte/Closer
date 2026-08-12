/**
 * Habit curbs — accepted spend tips permanently change how Maya/Jordan live.
 * Demo rule: you don’t get to accept “skip delivery” and keep DoorDashing.
 */

import type { Recommendation, Transaction, TxCategory, UserProfile } from "./types";
import { mergeCurbedPatterns, patternsCurbedByTip } from "./risk";
import { formatMoney } from "./utils";

/** Share of monthly lifestyle each pattern usually burns. */
const PATTERN_LIFESTYLE_SHARE: Record<string, number> = {
  delivery: 0.22,
  coffee: 0.08,
  uber: 0.07,
  rideshare: 0.05,
  nightlife: 0.1,
  bnpl: 0.12,
  gaming: 0.04,
  subscriptions: 0.08,
  gym: 0.1,
  premium_grocery: 0.1,
  tech_shock: 0.02,
  auto_shock: 0.02,
};

const PATTERN_CATEGORY: Record<
  string,
  { category: TxCategory; merchant: string }
> = {
  delivery: { category: "food", merchant: "DoorDash / Uber Eats" },
  coffee: { category: "coffee", merchant: "Coffee runs" },
  uber: { category: "transport", merchant: "Uber / Lyft" },
  rideshare: { category: "transport", merchant: "Rideshare" },
  nightlife: { category: "social", merchant: "Nightlife / bars" },
  bnpl: { category: "shopping", merchant: "Shopping / BNPL" },
  gaming: { category: "shopping", merchant: "Gaming / microtx" },
  subscriptions: { category: "subscriptions", merchant: "Subscriptions" },
  gym: { category: "health", merchant: "Off-campus gym" },
  premium_grocery: { category: "food", merchant: "Whole Foods / premium groceries" },
};

/** Residual lifestyle buckets when no pattern tip covers them. */
const RESIDUAL_BUCKETS: {
  category: TxCategory;
  merchant: string;
  share: number;
  /** If any of these are curbed, drop this residual too */
  blockedBy?: string[];
}[] = [
  {
    category: "food",
    merchant: "Campus / grocery basics",
    share: 0.28,
    blockedBy: ["delivery", "premium_grocery"],
  },
  {
    category: "shopping",
    merchant: "Shopping",
    share: 0.18,
    blockedBy: ["bnpl", "gaming"],
  },
  { category: "social", merchant: "Social", share: 0.12, blockedBy: ["nightlife"] },
  {
    category: "transport",
    merchant: "Transport",
    share: 0.1,
    blockedBy: ["uber", "rideshare"],
  },
  { category: "other", merchant: "Misc lifestyle", share: 0.1 },
];

export function dailyBurnCutFromTip(rec: Recommendation): number {
  const monthly =
    rec.monthlyRecurringSavings && rec.monthlyRecurringSavings > 0
      ? rec.monthlyRecurringSavings
      : rec.savingsAmount;
  return Math.max(1, Math.round(monthly / 30));
}

/** Apply one accepted habit tip onto the user profile (burn + pattern curb). */
export function applyTipHabitToUser(
  user: UserProfile,
  rec: Recommendation
): UserProfile {
  const cut = dailyBurnCutFromTip(rec);
  return {
    ...user,
    typicalDiscretionaryPerDay: Math.max(
      8,
      user.typicalDiscretionaryPerDay - cut
    ),
    curbedPatternKeys: mergeCurbedPatterns(user.curbedPatternKeys, rec.tipKey),
  };
}

/** How much of lifestyle $ survives after accepted curbs (0.25–1). */
export function lifestyleCurbMultiplier(curbedPatternKeys: string[] = []): number {
  const curbed = new Set(curbedPatternKeys);
  let removed = 0;
  for (const key of curbed) {
    removed += PATTERN_LIFESTYLE_SHARE[key] ?? 0;
  }
  return Math.max(0.25, Math.min(1, 1 - removed));
}

export interface LifestyleSpendSlice {
  category: TxCategory;
  merchant: string;
  amount: number;
  patternKey?: string;
}

/**
 * Turn a monthly lifestyle budget into category rows, skipping curbed patterns.
 * Totals drop — we do not quietly move Equinox money into shopping.
 * If `activePatternKeys` is set, only those habits can appear (persona truth).
 */
export function planLifestyleSpend(
  budget: number,
  curbedPatternKeys: string[] = [],
  activePatternKeys?: string[]
): LifestyleSpendSlice[] {
  if (budget < 1) return [];
  const curbed = new Set(curbedPatternKeys);
  const active =
    activePatternKeys && activePatternKeys.length > 0
      ? new Set(activePatternKeys)
      : null;
  const relevantCurbed = active
    ? [...curbed].filter((k) => active.has(k))
    : [...curbed];
  const mult = lifestyleCurbMultiplier(relevantCurbed);
  const pool = Math.max(0, Math.round(budget * mult));
  if (pool < 1) return [];

  const slices: LifestyleSpendSlice[] = [];
  let allocated = 0;

  const patternOrder = [
    "delivery",
    "coffee",
    "uber",
    "rideshare",
    "nightlife",
    "bnpl",
    "subscriptions",
    "premium_grocery",
    "gaming",
    "gym",
  ];
  for (const key of patternOrder) {
    if (curbed.has(key)) continue;
    if (active && !active.has(key)) continue;
    const share = PATTERN_LIFESTYLE_SHARE[key];
    const meta = PATTERN_CATEGORY[key];
    if (!share || !meta) continue;
    const amount = Math.round(pool * share);
    if (amount < 3) continue;
    slices.push({
      category: meta.category,
      merchant: meta.merchant,
      amount,
      patternKey: key,
    });
    allocated += amount;
  }

  // Light residual only when the persona still has related habits open
  for (const bucket of RESIDUAL_BUCKETS) {
    if (bucket.blockedBy?.some((k) => curbed.has(k))) continue;
    if (
      active &&
      bucket.blockedBy &&
      !bucket.blockedBy.some((k) => active.has(k))
    ) {
      // Residual shopping only if she ever had bnpl/gaming, etc.
      continue;
    }
    if (active && !bucket.blockedBy && bucket.category === "other") {
      // tiny misc ok
    } else if (active && bucket.blockedBy) {
      // already handled
    }
    const amount = Math.round(pool * bucket.share * 0.35);
    if (amount < 3) continue;
    slices.push({
      category: bucket.category,
      merchant: bucket.merchant,
      amount,
      patternKey: undefined,
    });
    allocated += amount;
  }

  if (allocated > pool && allocated > 0) {
    const scale = pool / allocated;
    return slices
      .map((s) => ({ ...s, amount: Math.round(s.amount * scale) }))
      .filter((s) => s.amount >= 1);
  }
  return slices;
}

export function describeLifestyleCurbs(curbedPatternKeys: string[] = []): string {
  if (curbedPatternKeys.length === 0) return "no habit curbs yet";
  const labels = curbedPatternKeys
    .map((k) => PATTERN_CATEGORY[k]?.merchant ?? k)
    .slice(0, 4);
  return `curbed: ${labels.join(", ")}`;
}

/**
 * Demo compliance: pending spend tips apply themselves when time advances.
 * Maya can’t “ignore Closer” in the interview build.
 */
export function forceApplyPendingHabitTips(input: {
  user: UserProfile;
  recommendations: Recommendation[];
  demoToday: string;
}): {
  user: UserProfile;
  recommendations: Recommendation[];
  applied: Recommendation[];
  detail: string;
} {
  const pending = input.recommendations.filter(
    (r) =>
      r.status === "pending" &&
      (r.kind === "spend_pattern" || r.kind === "risk_avoidance")
  );
  if (pending.length === 0) {
    return {
      user: input.user,
      recommendations: input.recommendations,
      applied: [],
      detail: "",
    };
  }

  let user = input.user;
  const appliedIds = new Set<string>();
  const appliedTipKeys = new Set<string>();
  const applied: Recommendation[] = [];

  for (const rec of pending) {
    if (rec.tipKey && appliedTipKeys.has(rec.tipKey)) continue;
    user = applyTipHabitToUser(user, rec);
    applied.push(rec);
    appliedIds.add(rec.id);
    if (rec.tipKey) appliedTipKeys.add(rec.tipKey);
  }

  const recommendations = input.recommendations.map((r) => {
    if (appliedIds.has(r.id)) return { ...r, status: "accepted" as const };
    if (
      r.status === "pending" &&
      r.tipKey &&
      appliedTipKeys.has(r.tipKey)
    ) {
      return { ...r, status: "superseded" as const };
    }
    return r;
  });

  const savedMo = applied.reduce(
    (s, r) => s + (r.monthlyRecurringSavings || r.savingsAmount),
    0
  );
  const detail = `Closer locked in ${applied.length} habit tip${
    applied.length === 1 ? "" : "s"
  } (~${formatMoney(savedMo)}/mo lifestyle) — ${describeLifestyleCurbs(
    user.curbedPatternKeys
  )}`;

  return { user, recommendations, applied, detail };
}

/** Patterns silenced for tip builders (accepted tips). */
export function curbedKeysFromAcceptedTips(
  recommendations: Recommendation[]
): string[] {
  const keys = new Set<string>();
  for (const r of recommendations) {
    if (r.status !== "accepted" || !r.tipKey) continue;
    for (const p of patternsCurbedByTip(r.tipKey)) keys.add(p);
  }
  return [...keys];
}
