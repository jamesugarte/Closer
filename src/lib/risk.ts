import { AIRPODS_GOAL_ID } from "./mock-data-ids";
import { daysFromSavings } from "./calculations";
import { unforeseenTransactions } from "./transactions";
import type { Recommendation, RiskState, Transaction } from "./types";

/**
 * Build a risk profile from unforeseen ledger rows.
 * Transparent prototype math — not a credit-bureau score.
 */
export function buildRiskProfile(
  transactions: Transaction[],
  studentName = "This student"
): Omit<
  RiskState,
  "pendingGoodJobBonus" | "lastQuietMonthBonusOffered" | "spentThisMonth" | "rolledOver"
> & { suggestedMonthlyBudget: number; avgShock: number; shockCount: number } {
  const shocks = unforeseenTransactions(transactions);
  const totalShock = Math.abs(shocks.reduce((s, t) => s + t.amount, 0));
  const shockCount = shocks.length;
  const monthlyFromHistory = Math.round(totalShock / 2);

  const suggestedMonthlyBudget = Math.max(
    60,
    Math.min(150, Math.round(monthlyFromHistory / 10) * 10)
  );

  const byCat: Record<string, number> = {};
  for (const s of shocks) {
    byCat[s.category] = (byCat[s.category] ?? 0) + Math.abs(s.amount);
  }
  const topShockCategories = Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);

  let level: RiskState["level"] = "Moderate";
  if (shockCount <= 2 && suggestedMonthlyBudget <= 70) level = "Low";
  if (shockCount >= 4 || suggestedMonthlyBudget >= 100) level = "Elevated";

  const shockLabels =
    topShockCategories.length > 0
      ? topShockCategories.join(", ")
      : "misc shocks";

  const summary =
    level === "Elevated"
      ? `${studentName} had ${shockCount} unforeseen hits (~$${totalShock}) in recent weeks — ${shockLabels}. A $${suggestedMonthlyBudget}/mo risk earmark keeps goals from getting raided.`
      : `History shows occasional shocks (avg ~$${Math.round(totalShock / Math.max(shockCount, 1))} each). A $${suggestedMonthlyBudget}/mo risk earmark protects goal progress when life happens.`;

  return {
    monthlyBudget: suggestedMonthlyBudget,
    level,
    summary,
    topShockCategories,
    suggestedMonthlyBudget,
    avgShock: Math.round(totalShock / Math.max(shockCount, 1)),
    shockCount,
  };
}

export function riskReserveAvailable(risk: RiskState): number {
  return Math.max(0, risk.monthlyBudget + risk.rolledOver - risk.spentThisMonth);
}

function spendFor(
  transactions: Transaction[],
  ...keys: string[]
): { amount: number; ids: string[] } {
  const matched = transactions.filter(
    (t) => t.patternKey && keys.includes(t.patternKey)
  );
  return {
    amount: Math.abs(matched.reduce((s, t) => s + t.amount, 0)),
    ids: matched.map((t) => t.id),
  };
}

function txExists(transactions: Transaction[], id: string): boolean {
  return transactions.some((t) => t.id === id);
}

const SEMESTER_MONTHS = 4;

/**
 * Ledger patternKeys permanently silenced when a tip is accepted.
 * Cancel Equinox once → gym spend never regenerates that tip.
 */
export const TIP_CURB_PATTERNS: Record<string, string[]> = {
  "habit-gym-campus": ["gym"],
  "habit-grocery-swap": ["premium_grocery"],
  "sub-trim-stack": ["subscriptions"],
  "habit-shuttle": ["uber", "rideshare"],
  "habit-pickup": ["delivery"],
  "habit-delivery-batch": ["delivery"],
  "habit-coffee": ["coffee"],
  "habit-nightlife-cap": ["nightlife"],
  "habit-bnpl-pause": ["bnpl"],
  "habit-gaming-micro": ["gaming"],
  "risk-phone-protect": ["tech_shock"],
  "risk-parking": ["auto_shock"],
};

export function patternsCurbedByTip(tipKey: string | undefined): string[] {
  if (!tipKey) return [];
  return TIP_CURB_PATTERNS[tipKey] ?? [];
}

export function mergeCurbedPatterns(
  existing: string[] | undefined,
  tipKey: string | undefined
): string[] {
  const next = new Set(existing ?? []);
  for (const key of patternsCurbedByTip(tipKey)) next.add(key);
  return [...next];
}

function tipTitle(days: number, goalName: string): string {
  const unit = days === 1 ? "day" : "days";
  if (
    goalName === "breathing room" ||
    goalName === "runway" ||
    goalName === "solvency"
  ) {
    return goalName === "solvency"
      ? `Gain ${days} ${unit} toward solvency`
      : `Gain ${days} ${unit} of runway`;
  }
  return `Move ${goalName} ${days} ${unit} closer`;
}

/** One accept now + keep-it-up over a semester. */
function withOngoing(
  savingsNow: number,
  monthlyRecurring: number,
  dailyRate: number
): {
  estimatedDaysGained: number;
  monthlyRecurringSavings: number;
  estimatedDaysGainedOngoing: number;
} {
  return {
    estimatedDaysGained: daysFromSavings(savingsNow, dailyRate),
    monthlyRecurringSavings: Math.round(monthlyRecurring),
    estimatedDaysGainedOngoing: daysFromSavings(
      monthlyRecurring * SEMESTER_MONTHS,
      dailyRate
    ),
  };
}

/**
 * Pattern-sourced tips — each cites ledger evidence that actually exists.
 * Closer only recommends; nothing moves until the student accepts.
 */
export function buildPatternRecommendations(
  transactions: Transaction[],
  dailyRate: number,
  goalId: string = AIRPODS_GOAL_ID,
  goalName: string = "your goal",
  /** Patterns already curbed by accepted tips — skip regenerating those tips */
  curbedPatternKeys: string[] = []
): Recommendation[] {
  const curbed = new Set(curbedPatternKeys);
  const live = transactions.filter(
    (t) => !t.patternKey || !curbed.has(t.patternKey)
  );
  const rides = spendFor(live, "uber", "rideshare");
  const delivery = spendFor(live, "delivery");
  const coffee = spendFor(live, "coffee");
  const nightlife = spendFor(live, "nightlife");
  const bnpl = spendFor(live, "bnpl");
  const gaming = spendFor(live, "gaming");
  const subs = spendFor(live, "subscriptions");
  const gym = spendFor(live, "gym");
  const premiumGrocery = spendFor(live, "premium_grocery");

  const candidates: Recommendation[] = [];

  if (gym.amount > 0) {
    const now = 89;
    const ongoing = withOngoing(now, 89, dailyRate);
    candidates.push({
      id: `${goalId}-rec-gym-campus`,
      tipKey: "habit-gym-campus",
      repeatable: false,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Cancel Equinox — use campus Rec (already in your fees). Same sweat, $0/mo.",
      savingsAmount: now,
      ...ongoing,
      disruptionScore: 2,
      category: "health",
      lifestyleImpact: "Medium",
      status: "pending",
      goalId,
      evidenceTransactionIds: gym.ids.slice(0, 3),
      evidenceSummary: `$${gym.amount.toFixed(0)} on off-campus gym while Rec is paid for`,
    });
  }

  if (premiumGrocery.amount > 0) {
    const now = 40;
    const ongoing = withOngoing(now, 55, dailyRate);
    candidates.push({
      id: `${goalId}-rec-grocery-swap`,
      tipKey: "habit-grocery-swap",
      repeatable: false,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Skip Whole Foods — use the meal plan + Aldi / campus market for snacks.",
      savingsAmount: now,
      ...ongoing,
      disruptionScore: 2,
      category: "food",
      lifestyleImpact: "Medium",
      status: "pending",
      goalId,
      evidenceTransactionIds: premiumGrocery.ids.slice(0, 4),
      evidenceSummary: `$${premiumGrocery.amount.toFixed(0)} at Whole Foods while meal plan sits unused`,
    });
  }

  if (subs.amount > 0 || txExists(live, "tx-sub-canva")) {
    const ids = subs.ids.length
      ? subs.ids
      : txExists(live, "tx-sub-canva")
        ? ["tx-sub-canva"]
        : [];
    const cutNow = Math.min(45, Math.round(subs.amount * 0.4) || 15);
    const monthlyCut = Math.max(cutNow, Math.round(subs.amount * 0.35));
    const ongoing = withOngoing(cutNow, monthlyCut, dailyRate);
    candidates.push({
      id: `${goalId}-rec-subs-trim`,
      tipKey: "sub-trim-stack",
      repeatable: false,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Trim the stack — keep one streamer + Spotify student; cancel the rest (Disney, Hulu, unused Canva).",
      savingsAmount: cutNow,
      ...ongoing,
      disruptionScore: 1,
      category: "subscriptions",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: ids.slice(0, 6),
      evidenceSummary:
        subs.amount > 0
          ? `$${subs.amount.toFixed(0)}/mo-ish across Netflix, Spotify, Disney+, Hulu, Prime, gaming`
          : "Trial converted — unused this month",
    });
  }

  if (rides.amount > 0) {
    const ongoing = withOngoing(18, 36, dailyRate);
    candidates.push({
      id: `${goalId}-rec-shuttle`,
      tipKey: "habit-shuttle",
      repeatable: true,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Use the free campus shuttle instead of Uber / rideshare twice this week.",
      savingsAmount: 18,
      ...ongoing,
      disruptionScore: 1,
      category: "transport",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: rides.ids.slice(0, 4),
      evidenceSummary: `$${rides.amount.toFixed(0)} on rideshare in the last few weeks`,
    });
  }

  if (delivery.amount > 0) {
    const pickup = withOngoing(7, 28, dailyRate);
    candidates.push({
      id: `${goalId}-rec-pickup`,
      tipKey: "habit-pickup",
      repeatable: true,
      kind: "spend_pattern",
      title: tipTitle(pickup.estimatedDaysGained, goalName),
      description: "Skip one delivery fee by using campus pickup.",
      savingsAmount: 7,
      ...pickup,
      disruptionScore: 1,
      category: "food",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: delivery.ids.slice(0, 4),
      evidenceSummary: `$${delivery.amount.toFixed(0)} on delivery apps recently`,
    });
    const batch = withOngoing(15, 60, dailyRate);
    candidates.push({
      id: `${goalId}-rec-delivery-batch`,
      tipKey: "habit-delivery-batch",
      repeatable: true,
      kind: "spend_pattern",
      title: tipTitle(batch.estimatedDaysGained, goalName),
      description: "Cook one double-batch meal instead of two delivery nights.",
      savingsAmount: 15,
      ...batch,
      disruptionScore: 2,
      category: "food",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: delivery.ids.slice(0, 4),
      evidenceSummary: "DoorDash / Uber Eats fees stacking on top of meal cost",
    });
  }

  if (coffee.amount > 0) {
    const ongoing = withOngoing(9, 36, dailyRate);
    candidates.push({
      id: `${goalId}-rec-coffee`,
      tipKey: "habit-coffee",
      repeatable: true,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description: "Brew coffee at home three mornings instead of campus cafés.",
      savingsAmount: 9,
      ...ongoing,
      disruptionScore: 2,
      category: "habits",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: coffee.ids.slice(0, 5),
      evidenceSummary: `$${coffee.amount.toFixed(0)} on coffee runs this month`,
    });
  }

  if (nightlife.amount > 0) {
    const ongoing = withOngoing(22, 44, dailyRate);
    candidates.push({
      id: `${goalId}-rec-nightlife`,
      tipKey: "habit-nightlife-cap",
      repeatable: true,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Cap nightlife to one paid night out this week — cover charge + bar tabs add up fast.",
      savingsAmount: 22,
      ...ongoing,
      disruptionScore: 3,
      category: "social",
      lifestyleImpact: "Medium",
      status: "pending",
      goalId,
      evidenceTransactionIds: nightlife.ids.slice(0, 4),
      evidenceSummary: `$${nightlife.amount.toFixed(0)} on nightlife recently`,
    });
  }

  if (bnpl.amount > 0) {
    const ongoing = withOngoing(25, 40, dailyRate);
    candidates.push({
      id: `${goalId}-rec-bnpl`,
      tipKey: "habit-bnpl-pause",
      repeatable: false,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Pause new Klarna / Afterpay orders until current installments clear.",
      savingsAmount: 25,
      ...ongoing,
      disruptionScore: 2,
      category: "shopping",
      lifestyleImpact: "Medium",
      status: "pending",
      goalId,
      evidenceTransactionIds: bnpl.ids.slice(0, 3),
      evidenceSummary: `$${bnpl.amount.toFixed(0)} in BNPL / installment spends`,
    });
  }

  if (gaming.amount > 0) {
    const ongoing = withOngoing(12, 25, dailyRate);
    candidates.push({
      id: `${goalId}-rec-gaming`,
      tipKey: "habit-gaming-micro",
      repeatable: true,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Skip in-game purchases this week — put that toward breathing room instead.",
      savingsAmount: 12,
      ...ongoing,
      disruptionScore: 2,
      category: "entertainment",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: gaming.ids.slice(0, 3),
      evidenceSummary: `$${gaming.amount.toFixed(0)} on gaming microtransactions`,
    });
  }

  if (txExists(live, "tx-textbook")) {
    const ongoing = withOngoing(30, 0, dailyRate);
    candidates.push({
      id: `${goalId}-rec-textbook-used`,
      tipKey: "risk-textbook-used",
      repeatable: false,
      kind: "risk_avoidance",
      title: "Reduce education shock risk",
      description: `Next required book: check campus exchange / used first so textbook surprises don’t raid your ${goalName} reserve.`,
      savingsAmount: 30,
      estimatedDaysGained: ongoing.estimatedDaysGained,
      disruptionScore: 2,
      category: "education",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: ["tx-textbook"],
      evidenceSummary: "$62 mid-syllabus bookstore hit tagged as unforeseen",
    });
  }

  if (txExists(live, "tx-tire")) {
    const ongoing = withOngoing(20, 0, dailyRate);
    candidates.push({
      id: `${goalId}-rec-tire-fund`,
      tipKey: "risk-tire-fund",
      repeatable: false,
      kind: "risk_avoidance",
      title: "Protect goals from auto shocks",
      description: `Keep your risk earmark topped up after the flat tire — Closer recommends not dipping into ${goalName} when the next car surprise hits.`,
      savingsAmount: 20,
      estimatedDaysGained: ongoing.estimatedDaysGained,
      disruptionScore: 1,
      category: "auto",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: ["tx-tire"],
      evidenceSummary: "$85 Campus Auto Care — unforeseen, not discretionary fun",
    });
  }

  // Jordan-style shocks (phone / parking / urgent care)
  const phoneShock = live.find((t) => t.patternKey === "tech_shock");
  if (phoneShock) {
    const ongoing = withOngoing(20, 0, dailyRate);
    candidates.push({
      id: `${goalId}-rec-phone-case`,
      tipKey: "risk-phone-protect",
      repeatable: false,
      kind: "risk_avoidance",
      title: "Protect cash from tech shocks",
      description:
        "After the screen repair, keep risk topped up so the next phone hit doesn’t wipe checking.",
      savingsAmount: 20,
      estimatedDaysGained: ongoing.estimatedDaysGained,
      disruptionScore: 1,
      category: "shopping",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: [phoneShock.id],
      evidenceSummary: `${phoneShock.merchant} — unforeseen tech repair`,
    });
  }

  const autoShock = live.find((t) => t.patternKey === "auto_shock");
  if (autoShock) {
    const ongoing = withOngoing(15, 0, dailyRate);
    candidates.push({
      id: `${goalId}-rec-parking`,
      tipKey: "risk-parking",
      repeatable: false,
      kind: "risk_avoidance",
      title: "Avoid another parking hit",
      description:
        "Use campus lots / shuttle for game days so tickets don’t steal from checking.",
      savingsAmount: 15,
      estimatedDaysGained: ongoing.estimatedDaysGained,
      disruptionScore: 1,
      category: "auto",
      lifestyleImpact: "Low",
      status: "pending",
      goalId,
      evidenceTransactionIds: [autoShock.id],
      evidenceSummary: `${autoShock.merchant} — unforeseen`,
    });
  }

  if (
    txExists(live, "tx-venmo-dinner") ||
    txExists(live, "tx-venmo-concert")
  ) {
    const ongoing = withOngoing(12, 24, dailyRate);
    candidates.push({
      id: `${goalId}-rec-venmo-cap`,
      tipKey: "habit-venmo-cap",
      repeatable: true,
      kind: "spend_pattern",
      title: tipTitle(ongoing.estimatedDaysGained, goalName),
      description:
        "Set a soft $25 Venmo social cap this weekend (split dinner, skip add-ons).",
      savingsAmount: 12,
      ...ongoing,
      disruptionScore: 2,
      category: "social",
      lifestyleImpact: "Medium",
      status: "pending",
      goalId,
      evidenceTransactionIds: ["tx-venmo-dinner", "tx-venmo-concert"].filter(
        (id) => txExists(live, id)
      ),
      evidenceSummary: "Social Venmo averaging ~$25/outing",
    });
  }

  return candidates;
}
