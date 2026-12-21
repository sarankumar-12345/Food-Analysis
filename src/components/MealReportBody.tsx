import { AlertTriangle, ArrowRightLeft, CheckCircle2, Info, MessageSquare, Scale } from 'lucide-react';
import { useState } from 'react';
import type { FoodAnalysisResult } from '../types/nutrition';
import { MacroDoughnutChart, NutrientBarChart } from './NutritionCharts';

interface MealReportBodyProps {
  result: FoodAnalysisResult;
  portionMultiplier: number;
  onMultiplierChange?: (mult: number) => void;
  onReanalyzeWithPortion?: (portionText: string) => void;
  isReanalyzing?: boolean;
  onAskAssistant?: () => void;
  savedNote?: string;
}

const MULTIPLIERS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function MealReportBody({
  result,
  portionMultiplier,
  onMultiplierChange,
  onReanalyzeWithPortion,
  isReanalyzing = false,
  onAskAssistant,
  savedNote,
}: MealReportBodyProps) {
  const [customPortion, setCustomPortion] = useState('');

  if (!result.isFood) {
    return (
      <div className="rounded-xl border border-[#F0DFA8] bg-[#FFFBF0] p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
          <div>
            <h3 className="text-base font-semibold text-[#112217]">No food detected in this photo</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#425548]">
              {result.nonFoodMessage ||
                'This image does not appear to contain a meal or drink. Please upload a clear photo of food for nutritional estimation.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const n = result.nutrition;
  const macroMetrics = [
    { label: 'Calories', value: n.calories, unit: 'kcal' },
    { label: 'Protein', value: n.protein, unit: 'g' },
    { label: 'Carbs', value: n.carbs, unit: 'g' },
    { label: 'Fat', value: n.fat, unit: 'g' },
    { label: 'Fiber', value: n.fiber, unit: 'g' },
    { label: 'Sugar', value: n.sugar, unit: 'g' },
  ];

  const handlePortionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPortion.trim() || !onReanalyzeWithPortion) return;
    onReanalyzeWithPortion(customPortion.trim());
    setCustomPortion('');
  };

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6EDE7] pb-5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-[#15803D]">
            AI Estimate · Not verified lab or medical data
          </p>
          <h3 className="mt-1 text-2xl font-bold tracking-tight text-[#112217]">
            {result.foodName}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5E50]">
            <span>{result.mealCategory}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Confidence: {result.confidencePercent}% ({result.confidenceLabel})
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Portion: {result.estimatedPortion}
              {portionMultiplier !== 1 ? ` (${portionMultiplier}× adjusted)` : ''}
            </span>
          </div>
          {result.confidenceNote ? (
            <p className="mt-2 text-xs leading-relaxed text-[#5E7264]">{result.confidenceNote}</p>
          ) : null}
        </div>

        {onAskAssistant ? (
          <button
            type="button"
            onClick={onAskAssistant}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#C6DBC9] bg-white px-3.5 py-2 text-xs font-semibold text-[#15803D] transition-colors hover:bg-[#EFF5F0]"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Ask Assistant
          </button>
        ) : null}
      </div>

      {/* Portion Clarification & Interactive Scaler */}
      {(result.needsPortionClarification || onMultiplierChange) && (
        <div
          className={`rounded-xl border p-4 ${
            result.needsPortionClarification
              ? 'border-[#EBD9A3] bg-[#FFFBF2]'
              : 'border-[#E2EAE3] bg-[#F7FAF7]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#112217]">
              <Scale className="h-4 w-4 text-[#15803D]" />
              <span>
                {result.needsPortionClarification
                  ? 'Confirm portion size for a better estimate'
                  : 'Adjust portion size'}
              </span>
            </div>
            {result.estimateRangeNote ? (
              <span className="text-[11px] text-[#5E7264]">{result.estimateRangeNote}</span>
            ) : null}
          </div>

          {result.needsPortionClarification && result.portionPrompt ? (
            <p className="mt-1.5 text-xs leading-relaxed text-[#425548]">{result.portionPrompt}</p>
          ) : null}

          <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {onMultiplierChange ? (
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Portion multiplier">
                {MULTIPLIERS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onMultiplierChange(m)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1.5 font-mono text-xs font-medium transition-colors tabular-nums ${
                      portionMultiplier === m
                        ? 'bg-[#15803D] text-white'
                        : 'bg-white text-[#425548] ring-1 ring-[#DDE6DE] hover:bg-[#EFF5F0]'
                    }`}
                  >
                    {m}×
                  </button>
                ))}
              </div>
            ) : null}

            {onReanalyzeWithPortion ? (
              <form onSubmit={handlePortionSubmit} className="flex flex-1 items-center gap-2 lg:max-w-sm">
                <input
                  type="text"
                  value={customPortion}
                  onChange={(e) => setCustomPortion(e.target.value)}
                  placeholder="e.g. 220 g, 1.5 cups, 2 slices"
                  aria-label="Exact portion size"
                  className="min-w-0 flex-1 rounded-lg border border-[#D4DFD5] bg-white px-3 py-1.5 text-xs text-[#112217] placeholder:text-[#6E8274] focus:border-[#15803D] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!customPortion.trim() || isReanalyzing}
                  className="whitespace-nowrap rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isReanalyzing ? 'Updating…' : 'Recalculate'}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      )}

      {/* 6 Estimated Nutritional Values Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E6EDE7] border-y border-[#E6EDE7] sm:grid-cols-3 sm:divide-y-0 lg:grid-cols-6">
        {macroMetrics.map((metric, idx) => (
          <div
            key={metric.label}
            className={`px-3 py-4 ${idx > 0 ? 'lg:border-l lg:border-[#E6EDE7]' : ''} ${
              idx % 2 === 1 ? 'border-l border-[#E6EDE7] sm:border-l-0' : ''
            } ${idx >= 3 ? 'sm:border-t sm:border-[#E6EDE7] lg:border-t-0' : ''} ${
              idx % 3 !== 0 ? 'sm:border-l sm:border-[#E6EDE7] lg:border-l' : ''
            }`}
          >
            <div className="text-xs font-medium text-[#5E7264]">{metric.label}</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-mono text-xl font-medium tracking-tight text-[#112217] tabular-nums">
                {metric.value}
              </span>
              <span className="text-xs text-[#5E7264]">{metric.unit}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Chart.js Visualizations */}
      <div className="grid grid-cols-1 gap-8 border-b border-[#E6EDE7] pb-6 md:grid-cols-12">
        <div className="md:col-span-5">
          <MacroDoughnutChart nutrition={n} />
        </div>
        <div className="border-t border-[#E6EDE7] pt-6 md:col-span-7 md:border-t-0 md:border-l md:pl-8 md:pt-0">
          <NutrientBarChart nutrition={n} />
        </div>
      </div>

      {/* Ingredients + Health Insights */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Possible Ingredients */}
        <div className="lg:col-span-5">
          <h4 className="text-sm font-semibold text-[#112217]">Possible ingredients</h4>
          <p className="mt-0.5 text-xs text-[#5E7264]">Visually inferred items & estimated amounts</p>
          <ul className="mt-3 divide-y divide-[#EDF2EE] border-t border-[#E6EDE7]">
            {result.ingredients.map((item, idx) => (
              <li
                key={`${item.name}-${idx}`}
                className="flex items-center justify-between gap-4 py-2.5 text-sm"
              >
                <span className="text-[#112217]">{item.name}</span>
                <span className="shrink-0 font-mono text-xs text-[#5E7264] tabular-nums">
                  {item.estimatedAmount}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* General Health Insights */}
        <div className="lg:col-span-7">
          <h4 className="text-sm font-semibold text-[#112217]">General health insights</h4>
          <p className="mt-0.5 text-xs text-[#5E7264]">Educational dietary observations — not medical advice</p>
          <div className="mt-3 divide-y divide-[#EDF2EE] border-t border-[#E6EDE7]">
            {result.healthInsights.map((insight, idx) => {
              const Icon =
                insight.tone === 'positive'
                  ? CheckCircle2
                  : insight.tone === 'caution'
                    ? AlertTriangle
                    : Info;
              const toneColor =
                insight.tone === 'positive'
                  ? 'text-[#15803D]'
                  : insight.tone === 'caution'
                    ? 'text-[#B45309]'
                    : 'text-[#4A5E50]';
              const toneText =
                insight.tone === 'positive'
                  ? 'Strength'
                  : insight.tone === 'caution'
                    ? 'Watch'
                    : 'Note';

              return (
                <div key={`${insight.title}-${idx}`} className="py-3">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${toneColor}`} strokeWidth={2} />
                    <span className="text-sm font-semibold text-[#112217]">{insight.title}</span>
                    <span className={`ml-auto text-[11px] font-medium ${toneColor}`}>
                      {toneText}
                    </span>
                  </div>
                  <p className="mt-1 pl-6 text-xs leading-relaxed text-[#425548]">{insight.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Healthier Alternatives */}
      <div className="border-t border-[#E6EDE7] pt-5">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="h-4 w-4 text-[#15803D]" />
          <h4 className="text-sm font-semibold text-[#112217]">Healthier food alternatives</h4>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
          {result.healthierAlternatives.map((alt, idx) => (
            <div
              key={`${alt.name}-${idx}`}
              className="rounded-lg border border-[#E2EAE3] bg-[#F7FAF7] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h5 className="text-sm font-semibold text-[#112217]">{alt.name}</h5>
              </div>
              <p className="mt-1 font-mono text-xs font-medium text-[#15803D] tabular-nums">
                {alt.estimatedCalorieDiff}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#425548]">{alt.reason}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Persistent Disclaimer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EDE7] pt-4 text-[11px] text-[#5E7264]">
        <span>
          Estimates are inferred from visual appearance and user inputs. Verify nutrition labels or consult a registered dietitian for medical diets.
        </span>
        {savedNote ? <span className="font-medium text-[#15803D]">{savedNote}</span> : null}
      </div>
    </div>
  );
}
