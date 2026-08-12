"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, UserRound } from "lucide-react";
import {
  summarizeFinancialHealth,
  type HealthMood,
} from "@/components/HealthChecksCard";
import { useApp } from "@/context/AppContext";
import { buildAppStateFromBlueprint } from "@/lib/build-state-from-profile";
import { runDiagnostic, type FinancialDiagnostic } from "@/lib/diagnostic";
import {
  blankBlueprint,
  JORDAN_BLUEPRINT,
  MAYA_BLUEPRINT,
} from "@/lib/personas";
import {
  type ProfileBlueprint,
  type SpendPatternId,
} from "@/lib/profile-blueprint";
import type { GoalCategory, IncomeStream } from "@/lib/types";
import { cn, formatMoney } from "@/lib/utils";

/** Income / expenses / goals / health — pick-card overview. */
function personaOverview(bp: ProfileBlueprint) {
  const state = buildAppStateFromBlueprint(bp);
  const health = summarizeFinancialHealth(state);
  return {
    income: health.liquidMonthly,
    expenses: health.netObligations,
    goals: bp.goals.length,
    freedom: health.freedom,
    passCount: health.passCount,
    checkTotal: health.checks.length,
    mood: health.mood,
  };
}

type Step = "pick" | "custom" | "diagnostic";

const SPEND_OPTIONS: { id: SpendPatternId; label: string }[] = [
  { id: "heavy_delivery", label: "Heavy delivery" },
  { id: "rideshare_habit", label: "Rideshare habit" },
  { id: "nightlife", label: "Nightlife" },
  { id: "gaming_micro", label: "Gaming microtransactions" },
  { id: "bnpl_shopping", label: "BNPL / Klarna" },
  { id: "coffee_stack", label: "Coffee stack" },
  { id: "subscription_creep", label: "Subscription creep" },
];

const GOAL_CATS: GoalCategory[] = [
  "Technology",
  "Travel",
  "Fashion",
  "Experiences",
  "Other",
];

export default function LoginPage() {
  const router = useRouter();
  const { enterWithState } = useApp();
  const [step, setStep] = useState<Step>("pick");
  const [custom, setCustom] = useState<ProfileBlueprint>(() => blankBlueprint());
  const [diagnostic, setDiagnostic] = useState<FinancialDiagnostic | null>(
    null
  );

  function openDiagnostic(bp: ProfileBlueprint) {
    setDiagnostic(runDiagnostic(bp));
    setStep("diagnostic");
  }

  function enterApp(state = diagnostic?.appState) {
    if (!state) return;
    enterWithState(state);
    router.replace("/");
  }

  return (
    <div className="h-dvh overflow-y-auto overscroll-contain">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 sm:py-12">
        <header className="mb-8 text-center sm:mb-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
            Closer
          </p>
          <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {step === "pick" && "Pick a student"}
            {step === "custom" && "Build a student profile"}
            {step === "diagnostic" && "Snapshot"}
          </h1>
          {step === "custom" && (
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
              Identity, cash, income, and one goal.
            </p>
          )}
        </header>

        {step === "pick" && (
          <PickStep
            onMaya={() => openDiagnostic(MAYA_BLUEPRINT)}
            onJordan={() => openDiagnostic(JORDAN_BLUEPRINT)}
            onCustom={() => {
              setCustom(blankBlueprint());
              setStep("custom");
            }}
          />
        )}

        {step === "custom" && (
          <CustomIntakeForm
            value={custom}
            onChange={setCustom}
            onBack={() => setStep("pick")}
            onRun={() => openDiagnostic(custom)}
          />
        )}

        {step === "diagnostic" && diagnostic && (
          <DiagnosticView
            diagnostic={diagnostic}
            onBack={() => setStep("pick")}
            onEnter={() => enterApp(diagnostic.appState)}
          />
        )}
      </div>
    </div>
  );
}

function PickStep({
  onMaya,
  onJordan,
  onCustom,
}: {
  onMaya: () => void;
  onJordan: () => void;
  onCustom: () => void;
}) {
  const maya = personaOverview(MAYA_BLUEPRINT);
  const jordan = personaOverview(JORDAN_BLUEPRINT);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <PersonaCard
        name="Maya"
        income={maya.income}
        expenses={maya.expenses}
        goals={maya.goals}
        freedom={maya.freedom}
        passCount={maya.passCount}
        checkTotal={maya.checkTotal}
        mood={maya.mood}
        onSelect={onMaya}
      />
      <PersonaCard
        name="Jordan"
        income={jordan.income}
        expenses={jordan.expenses}
        goals={jordan.goals}
        freedom={jordan.freedom}
        passCount={jordan.passCount}
        checkTotal={jordan.checkTotal}
        mood={jordan.mood}
        onSelect={onJordan}
      />
      <button
        type="button"
        onClick={onCustom}
        className="sm:col-span-2 flex items-center justify-between gap-4 rounded-2xl border border-dashed border-black/15 bg-white/50 px-5 py-4 text-left transition hover:border-accent/40 hover:bg-white/80"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <UserRound className="h-5 w-5" />
          </div>
          <p className="font-display text-lg font-semibold">Custom student</p>
        </div>
        <ArrowRight className="h-5 w-5 shrink-0 text-accent" />
      </button>
    </div>
  );
}

function PersonaCard({
  name,
  income,
  expenses,
  goals,
  freedom,
  passCount,
  checkTotal,
  mood,
  onSelect,
}: {
  name: string;
  income: number;
  expenses: number;
  goals: number;
  freedom: number;
  passCount: number;
  checkTotal: number;
  mood: HealthMood;
  onSelect: () => void;
}) {
  const MoodIcon = mood.Icon;
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col rounded-2xl border border-black/8 bg-white/80 p-5 text-left shadow-sm transition hover:border-accent/35 hover:shadow-md"
    >
      <h2 className="font-display text-2xl font-semibold">{name}</h2>

      {/* Monthly check-in — same language as Home */}
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-black/[0.03] px-3 py-3">
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.95rem] ring-2",
            mood.badge,
            mood.ring
          )}
          aria-hidden
        >
          <MoodIcon className={cn("h-5 w-5", mood.iconColor)} strokeWidth={2.25} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted">
            Financial health
          </p>
          <p className="font-display text-base font-semibold leading-tight">
            {mood.title}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-muted">
            {freedom}/100 · {passCount}/{checkTotal} checks
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2">
        <div>
          <dt className="text-[10px] uppercase tracking-wide text-muted">
            Income
          </dt>
          <dd className="text-sm font-semibold tabular-nums">
            {formatMoney(income)}
            <span className="font-normal text-muted">/mo</span>
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wide text-muted">
            Expenses
          </dt>
          <dd className="text-sm font-semibold tabular-nums">
            {formatMoney(expenses)}
            <span className="font-normal text-muted">/mo</span>
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wide text-muted">
            Goals
          </dt>
          <dd className="text-sm font-semibold tabular-nums">{goals}</dd>
        </div>
      </dl>
      <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-accent group-hover:gap-2">
        Continue <ArrowRight className="h-4 w-4" />
      </span>
    </button>
  );
}

function CustomIntakeForm({
  value,
  onChange,
  onBack,
  onRun,
}: {
  value: ProfileBlueprint;
  onChange: (next: ProfileBlueprint) => void;
  onBack: () => void;
  onRun: () => void;
}) {
  const goal = value.goals[0] ?? {
    name: "Primary goal",
    targetPrice: 250,
    fundedAmount: 0,
    category: "Other" as GoalCategory,
    priority: 1,
  };

  const canRun = useMemo(
    () => value.name.trim().length > 0 && goal.name.trim().length > 0,
    [value.name, goal.name]
  );

  const patch = (partial: Partial<ProfileBlueprint>) =>
    onChange({ ...value, ...partial });

  const setGoal = (g: Partial<typeof goal>) =>
    patch({ goals: [{ ...goal, ...g, priority: 1 }] });

  const setStream = (idx: number, partial: Partial<IncomeStream>) => {
    const streams = [...value.incomeStreams];
    streams[idx] = { ...streams[idx], ...partial };
    patch({ incomeStreams: streams });
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to personas
      </button>

      <Section title="Identity">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name *">
            <input
              className={inputCls}
              value={value.name}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder="Alex"
            />
          </Field>
          <Field label="Age">
            <input
              type="number"
              className={inputCls}
              value={value.age}
              onChange={(e) => patch({ age: Number(e.target.value) || 18 })}
            />
          </Field>
          <Field label="College year">
            <select
              className={inputCls}
              value={value.collegeYear}
              onChange={(e) =>
                patch({
                  collegeYear: Number(e.target.value) as 1 | 2 | 3 | 4,
                })
              }
            >
              {[1, 2, 3, 4].map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Demo today">
            <input
              type="date"
              className={inputCls}
              value={value.demoToday}
              onChange={(e) => patch({ demoToday: e.target.value })}
            />
          </Field>
          <Field label="Life situation" className="sm:col-span-2">
            <textarea
              className={cn(inputCls, "min-h-[72px]")}
              value={value.lifeSituation}
              onChange={(e) => patch({ lifeSituation: e.target.value })}
              placeholder="Housing, job, parental help, pressure points…"
            />
          </Field>
        </div>
      </Section>

      <Section title="Cash position">
        <div className="grid gap-3 sm:grid-cols-2">
          <NumField
            label="Checking $"
            value={value.checkingBalance}
            onChange={(n) => patch({ checkingBalance: n })}
          />
          <NumField
            label="Goal reserve $"
            value={value.goalReserveBalance}
            onChange={(n) => patch({ goalReserveBalance: n })}
          />
          <NumField
            label="Risk cushion $"
            value={value.riskReserveBalance}
            onChange={(n) => patch({ riskReserveBalance: n })}
          />
          <NumField
            label="Daily auto-save $"
            value={value.dailyContributionRate}
            onChange={(n) => patch({ dailyContributionRate: n })}
          />
          <NumField
            label="Discretionary $/day"
            value={value.typicalDiscretionaryPerDay}
            onChange={(n) => patch({ typicalDiscretionaryPerDay: n })}
          />
          <NumField
            label="Risk monthly budget $"
            value={value.riskMonthlyBudget ?? 100}
            onChange={(n) => patch({ riskMonthlyBudget: n })}
          />
        </div>
      </Section>

      <Section title="Income">
        <div className="space-y-3">
          {value.incomeStreams.map((s, idx) => (
            <div
              key={s.id}
              className="grid gap-2 rounded-xl border border-black/5 bg-black/[0.02] p-3 sm:grid-cols-4"
            >
              <Field label="Label">
                <input
                  className={inputCls}
                  value={s.label}
                  onChange={(e) => setStream(idx, { label: e.target.value })}
                />
              </Field>
              <NumField
                label="Amount $"
                value={s.amount}
                onChange={(n) => setStream(idx, { amount: n })}
              />
              <Field label="Cadence">
                <select
                  className={inputCls}
                  value={s.cadence}
                  onChange={(e) =>
                    setStream(idx, {
                      cadence: e.target.value as IncomeStream["cadence"],
                    })
                  }
                >
                  <option value="biweekly">Biweekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="semester">Semester</option>
                </select>
              </Field>
              <Field label="Lands in checking">
                <select
                  className={inputCls}
                  value={s.landsInChecking ? "yes" : "no"}
                  onChange={(e) =>
                    setStream(idx, {
                      landsInChecking: e.target.value === "yes",
                    })
                  }
                >
                  <option value="yes">Yes</option>
                  <option value="no">No (aid credit)</option>
                </select>
              </Field>
            </div>
          ))}
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField
              label="Next paycheck $"
              value={value.nextPaycheckAmount}
              onChange={(n) => patch({ nextPaycheckAmount: n })}
            />
            <Field label="Next paycheck date">
              <input
                type="date"
                className={inputCls}
                value={value.nextPaycheckDate}
                onChange={(e) => patch({ nextPaycheckDate: e.target.value })}
              />
            </Field>
          </div>
        </div>
      </Section>

      <Section title="Primary goal">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Goal name *" className="sm:col-span-2">
            <input
              className={inputCls}
              value={goal.name}
              onChange={(e) => setGoal({ name: e.target.value })}
            />
          </Field>
          <NumField
            label="Target price $"
            value={goal.targetPrice}
            onChange={(n) => setGoal({ targetPrice: n })}
          />
          <NumField
            label="Funded so far $"
            value={goal.fundedAmount}
            onChange={(n) => setGoal({ fundedAmount: n })}
          />
          <Field label="Category">
            <select
              className={inputCls}
              value={goal.category}
              onChange={(e) =>
                setGoal({ category: e.target.value as GoalCategory })
              }
            >
              {GOAL_CATS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Deadline (optional)">
            <input
              type="date"
              className={inputCls}
              value={goal.optionalTargetDate ?? ""}
              onChange={(e) =>
                setGoal({
                  optionalTargetDate: e.target.value || undefined,
                })
              }
            />
          </Field>
        </div>
      </Section>

      <Section title="Spend patterns">
        <div className="flex flex-wrap gap-2">
          {SPEND_OPTIONS.map((opt) => {
            const on = value.spendPatterns.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  const next = on
                    ? value.spendPatterns.filter((p) => p !== opt.id)
                    : [...value.spendPatterns, opt.id];
                  patch({ spendPatterns: next });
                }}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  on
                    ? "border-accent bg-accent-soft text-accent-deep"
                    : "border-black/10 bg-white text-muted hover:border-black/20"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={value.useCollegePhaseDefaults}
            onChange={(e) =>
              patch({ useCollegePhaseDefaults: e.target.checked })
            }
          />
          Use dorm/apartment obligation defaults for college year
        </label>
      </Section>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/8 pt-4">
        <p className="text-xs text-muted">
          Arc defaults to course-correct for custom profiles.
        </p>
        <button
          type="button"
          disabled={!canRun}
          onClick={onRun}
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-deep disabled:opacity-40"
        >
          Continue <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function DiagnosticView({
  diagnostic,
  onBack,
  onEnter,
}: {
  diagnostic: FinancialDiagnostic;
  onBack: () => void;
  onEnter: () => void;
}) {
  const health = summarizeFinancialHealth(diagnostic.appState);
  const MoodIcon = health.mood.Icon;
  const goals = diagnostic.appState.goals.filter((g) => !g.purchased).length;

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="rounded-2xl border border-black/8 bg-white/85 p-5 shadow-sm sm:p-6">
        <h2 className="font-display text-2xl font-semibold sm:text-3xl">
          {diagnostic.name}
        </h2>

        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-black/[0.03] px-3 py-3">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.95rem] ring-2",
              health.mood.badge,
              health.mood.ring
            )}
            aria-hidden
          >
            <MoodIcon
              className={cn("h-5 w-5", health.mood.iconColor)}
              strokeWidth={2.25}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted">
              Financial health
            </p>
            <p className="font-display text-base font-semibold leading-tight">
              {health.mood.title}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-muted">
              {health.freedom}/100 · {health.passCount}/{health.checks.length}{" "}
              checks
            </p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-muted">
              Income
            </dt>
            <dd className="text-sm font-semibold tabular-nums">
              {formatMoney(health.liquidMonthly)}
              <span className="font-normal text-muted">/mo</span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-muted">
              Expenses
            </dt>
            <dd className="text-sm font-semibold tabular-nums">
              {formatMoney(health.netObligations)}
              <span className="font-normal text-muted">/mo</span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-muted">
              Goals
            </dt>
            <dd className="text-sm font-semibold tabular-nums">{goals}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        onClick={onEnter}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/25 transition hover:bg-accent-deep"
      >
        Enter Closer <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-black/8 bg-white/75 p-4 sm:p-5">
      <h3 className="font-display text-base font-semibold">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block text-xs font-medium text-muted", className)}>
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        className={inputCls}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
      />
    </Field>
  );
}

const inputCls =
  "w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-foreground outline-none ring-accent focus:ring-2";
