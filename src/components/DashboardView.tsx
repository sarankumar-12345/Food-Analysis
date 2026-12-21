import { ArrowRight, BarChart3, Camera } from 'lucide-react';
import type { MealHistoryEntry, NutritionValues } from '../types/nutrition';
import { formatAnalysisDateTime, roundNutrient } from '../utils/storage';
import { HistoryTrendChart, MacroDoughnutChart } from './NutritionCharts';
import { SafeImage } from './SafeImage';

interface DashboardViewProps {
  entries: MealHistoryEntry[];
  onGoAnalyze: () => void;
  onInspectEntry: (entry: MealHistoryEntry) => void;
  onGoHistory: () => void;
}

export function DashboardView({
  entries,
  onGoAnalyze,
  onInspectEntry,
  onGoHistory,
}: DashboardViewProps) {
  const foodEntries = entries.filter((e) => e.result.isFood);

  if (foodEntries.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#112217]">Nutrition overview</h2>
          <p className="mt-1 text-sm text-[#4A5E50]">
            Track estimated calories, macronutrient balance, and fiber trends across your analyzed meals.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-[#DDE6DE] bg-white px-6 py-20 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F5EC] text-[#15803D]">
            <BarChart3 className="h-5 w-5" strokeWidth={1.8} />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#112217]">No meal data yet</h3>
          <p className="mt-1.5 max-w-md text-sm text-[#4A5E50]">
            Analyze your first food photo or sample dish to populate your calorie trends, macro share charts, and daily nutrition summary.
          </p>
          <button
            type="button"
            onClick={onGoAnalyze}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
          >
            <Camera className="h-4 w-4" />
            Analyze First Meal
          </button>
        </div>
      </div>
    );
  }

  const totalCalories = foodEntries.reduce((acc, e) => acc + e.result.nutrition.calories, 0);
  const totalProtein = foodEntries.reduce((acc, e) => acc + e.result.nutrition.protein, 0);
  const totalCarbs = foodEntries.reduce((acc, e) => acc + e.result.nutrition.carbs, 0);
  const totalFat = foodEntries.reduce((acc, e) => acc + e.result.nutrition.fat, 0);
  const totalFiber = foodEntries.reduce((acc, e) => acc + e.result.nutrition.fiber, 0);
  const totalSugar = foodEntries.reduce((acc, e) => acc + e.result.nutrition.sugar, 0);

  const count = foodEntries.length;
  const avgNutrition: NutritionValues = {
    calories: Math.round(totalCalories / count),
    protein: roundNutrient(totalProtein / count),
    carbs: roundNutrient(totalCarbs / count),
    fat: roundNutrient(totalFat / count),
    fiber: roundNutrient(totalFiber / count),
    sugar: roundNutrient(totalSugar / count),
  };

  const kpis = [
    { label: 'Meals analyzed', value: String(count), unit: 'saved' },
    { label: 'Avg calories / meal', value: String(avgNutrition.calories), unit: 'kcal est.' },
    { label: 'Total logged energy', value: totalCalories.toLocaleString(), unit: 'kcal est.' },
    { label: 'Avg fiber / meal', value: String(avgNutrition.fiber), unit: 'g est.' },
  ];

  const categoryCounts = foodEntries.reduce<Record<string, number>>((acc, e) => {
    const cat = e.result.mealCategory;
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#112217]">Nutrition overview</h2>
          <p className="mt-1 text-sm text-[#4A5E50]">
            Summary of AI-estimated nutritional data stored in your local meal history.
          </p>
        </div>
        <div className="text-xs text-[#5E7264]">All figures are image-based estimates</div>
      </div>

      {/* 4-KPI Single-Elevation Strip */}
      <section className="grid grid-cols-2 divide-y divide-[#E6EDE7] overflow-hidden rounded-xl border border-[#DDE6DE] bg-white lg:grid-cols-4 lg:divide-y-0 lg:divide-x">
        {kpis.map((kpi, idx) => (
          <div key={kpi.label} className={`p-5 ${idx % 2 === 1 ? 'border-l border-[#E6EDE7] lg:border-l-0' : ''}`}>
            <div className="text-xs font-medium text-[#5E7264]">{kpi.label}</div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-medium tracking-tight text-[#112217] tabular-nums">
                {kpi.value}
              </span>
              <span className="text-xs text-[#5E7264]">{kpi.unit}</span>
            </div>
          </div>
        ))}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#DDE6DE] bg-white p-6 lg:col-span-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#112217]">
                Calories & protein across recent meals
              </h3>
              <p className="mt-0.5 text-xs text-[#5E7264]">
                Showing up to your 12 most recent analyzed dishes
              </p>
            </div>
          </div>
          <div className="mt-4">
            <HistoryTrendChart entries={foodEntries} />
          </div>
        </div>

        <div className="rounded-xl border border-[#DDE6DE] bg-white p-6 lg:col-span-4">
          <MacroDoughnutChart
            nutrition={avgNutrition}
            title="Average meal macro share"
            height={190}
          />
        </div>
      </section>

      {/* Recent Meals + Category Breakdown */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#DDE6DE] bg-white p-6 lg:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#112217]">Recent analyzed meals</h3>
            <button
              type="button"
              onClick={onGoHistory}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#15803D] transition-colors hover:text-[#166534]"
            >
              View full history
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E6EDE7] text-xs font-medium text-[#5E7264]">
                  <th className="pb-2.5 pr-4 font-medium">Meal</th>
                  <th className="pb-2.5 pr-4 font-medium">Analyzed</th>
                  <th className="pb-2.5 px-3 text-right font-medium">Calories</th>
                  <th className="pb-2.5 px-3 text-right font-medium">Protein</th>
                  <th className="pb-2.5 px-3 text-right font-medium">Carbs</th>
                  <th className="pb-2.5 pl-3 text-right font-medium">Fat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2EE]">
                {foodEntries.slice(0, 6).map((entry) => (
                  <tr
                    key={entry.id}
                    onClick={() => onInspectEntry(entry)}
                    className="cursor-pointer transition-colors hover:bg-[#F7FAF7]"
                  >
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <SafeImage
                          src={entry.imageDataUrl}
                          alt={entry.result.foodName}
                          className="h-9 w-9 shrink-0 rounded-md object-cover"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[#112217]">
                            {entry.result.foodName}
                          </div>
                          <div className="truncate text-xs text-[#5E7264]">
                            {entry.result.mealCategory} · {entry.result.confidencePercent}% conf.
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#5E7264] tabular-nums">
                      {formatAnalysisDateTime(entry.analyzedAt)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-medium text-[#112217] tabular-nums">
                      {entry.result.nutrition.calories} kcal
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                      {entry.result.nutrition.protein} g
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                      {entry.result.nutrition.carbs} g
                    </td>
                    <td className="py-3 pl-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                      {entry.result.nutrition.fat} g
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-[#DDE6DE] bg-white p-6 lg:col-span-4">
          <h3 className="text-sm font-semibold text-[#112217]">Meal categories</h3>
          <p className="mt-0.5 text-xs text-[#5E7264]">Distribution across saved analyses</p>
          <div className="mt-4 space-y-3.5">
            {Object.entries(categoryCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([category, catCount]) => {
                const share = Math.round((catCount / count) * 100);
                return (
                  <div key={category}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#112217]">{category}</span>
                      <span className="font-mono text-[#5E7264] tabular-nums">
                        {catCount} · {share}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EDF3EE]">
                      <div
                        className="h-full rounded-full bg-[#15803D]"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>

          <div className="mt-6 border-t border-[#E6EDE7] pt-4">
            <div className="text-xs font-medium text-[#112217]">Cumulative macros</div>
            <div className="mt-2 grid grid-cols-2 gap-y-2 text-xs text-[#425548]">
              <span>Protein</span>
              <span className="text-right font-mono tabular-nums">{roundNutrient(totalProtein)} g</span>
              <span>Carbs</span>
              <span className="text-right font-mono tabular-nums">{roundNutrient(totalCarbs)} g</span>
              <span>Fat</span>
              <span className="text-right font-mono tabular-nums">{roundNutrient(totalFat)} g</span>
              <span>Fiber</span>
              <span className="text-right font-mono tabular-nums">{roundNutrient(totalFiber)} g</span>
              <span>Sugar</span>
              <span className="text-right font-mono tabular-nums">{roundNutrient(totalSugar)} g</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
