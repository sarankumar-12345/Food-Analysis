import { useMemo, useState } from 'react';
import {
  Camera,
  Download,
  History,
  MessageSquare,
  Search,
  Trash2,
} from 'lucide-react';
import type { MealHistoryEntry } from '../types/nutrition';
import { exportHistoryToCsv, formatAnalysisDate, formatAnalysisDateTime } from '../utils/storage';
import { SafeImage } from './SafeImage';

interface HistoryViewProps {
  entries: MealHistoryEntry[];
  onInspectEntry: (entry: MealHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onAskAboutEntry: (entry: MealHistoryEntry) => void;
  onGoAnalyze: () => void;
}

const CATEGORIES = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Snack', 'Beverage'];

type SortKey = 'newest' | 'oldest' | 'calories_desc' | 'protein_desc';

export function HistoryView({
  entries,
  onInspectEntry,
  onDeleteEntry,
  onClearAll,
  onAskAboutEntry,
  onGoAnalyze,
}: HistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = entries.filter((entry) => {
      if (categoryFilter !== 'All' && entry.result.mealCategory !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const inName = entry.result.foodName.toLowerCase().includes(q);
      const inIngredients = entry.result.ingredients.some((i) =>
        i.name.toLowerCase().includes(q)
      );
      return inName || inIngredients;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime();
        case 'calories_desc':
          return b.result.nutrition.calories - a.result.nutrition.calories;
        case 'protein_desc':
          return b.result.nutrition.protein - a.result.nutrition.protein;
        case 'newest':
        default:
          return new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime();
      }
    });
  }, [entries, searchTerm, categoryFilter, sortBy]);

  if (entries.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#112217]">Meal history</h2>
          <p className="mt-1 text-sm text-[#4A5E50]">
            Review previously analyzed food items, dates, and estimated nutritional profiles.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-[#DDE6DE] bg-white px-6 py-20 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F5EC] text-[#15803D]">
            <History className="h-5 w-5" strokeWidth={1.8} />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#112217]">No analyzed meals saved yet</h3>
          <p className="mt-1.5 max-w-md text-sm text-[#4A5E50]">
            Every food analysis you run is automatically saved in this browser so you can compare meals, export CSV summaries, or revisit nutrition insights.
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#112217]">Meal history</h2>
          <p className="mt-1 text-sm text-[#4A5E50]">
            {entries.length} {entries.length === 1 ? 'meal' : 'meals'} stored locally in this browser · AI estimates, not lab-verified data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportHistoryToCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDE6DE] bg-white px-3.5 py-2 text-xs font-semibold text-[#112217] transition-colors hover:bg-[#EFF5F0] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>

          {confirmClear ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#F3C6C6] bg-[#FEF2F2] px-2.5 py-1.5">
              <span className="text-xs font-medium text-[#991B1B]">Clear all?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded px-2 py-0.5 text-xs font-semibold text-[#991B1B] underline hover:bg-[#FEE2E2]"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded px-2 py-0.5 text-xs font-medium text-[#4A5E50] hover:bg-white"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDE6DE] bg-white px-3.5 py-2 text-xs font-medium text-[#4A5E50] transition-colors hover:bg-[#FEF2F2] hover:text-[#991B1B]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#DDE6DE] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E8274]" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search meal or ingredient…"
            aria-label="Search meal history"
            className="w-full rounded-lg border border-[#D4DFD5] bg-[#FAFCFA] py-2 pl-9 pr-3 text-sm text-[#112217] placeholder:text-[#738679] focus:border-[#15803D] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter by meal category"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EFF5F0] p-1"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'bg-white text-[#112217] shadow-xs'
                    : 'text-[#4A5E50] hover:text-[#112217]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort meal history"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border border-[#D4DFD5] bg-white px-3 py-2 text-xs font-medium text-[#112217] focus:border-[#15803D] focus:outline-none"
          >
            <option value="newest">Sort: Newest first</option>
            <option value="oldest">Sort: Oldest first</option>
            <option value="calories_desc">Sort: Highest calories</option>
            <option value="protein_desc">Sort: Highest protein</option>
          </select>
        </div>
      </div>

      {/* History Table */}
      <div className="overflow-hidden rounded-xl border border-[#DDE6DE] bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#5E7264]">
            No meals match your current search or category filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E6EDE7] bg-[#F8FBF8] text-xs font-medium text-[#5E7264]">
                  <th className="px-4 py-3 font-medium">Food item</th>
                  <th className="px-3 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 text-right font-medium">Calories</th>
                  <th className="px-3 py-3 text-right font-medium">Protein</th>
                  <th className="px-3 py-3 text-right font-medium">Carbs</th>
                  <th className="px-3 py-3 text-right font-medium">Fat</th>
                  <th className="px-3 py-3 text-right font-medium">Fiber</th>
                  <th className="px-3 py-3 text-right font-medium">Sugar</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2EE]">
                {filtered.map((entry) => {
                  const n = entry.result.nutrition;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => onInspectEntry(entry)}
                      className="cursor-pointer transition-colors hover:bg-[#F7FAF7]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={entry.imageDataUrl}
                            alt={entry.result.foodName}
                            className="h-10 w-10 shrink-0 rounded-md object-cover"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[#112217]">
                              {entry.result.foodName}
                            </div>
                            <div className="truncate text-xs text-[#5E7264]">
                              {entry.result.mealCategory} · {entry.result.estimatedPortion}
                              {entry.portionMultiplier !== 1 ? ` (${entry.portionMultiplier}×)` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs text-[#5E7264] tabular-nums"
                        title={formatAnalysisDateTime(entry.analyzedAt)}
                      >
                        {formatAnalysisDate(entry.analyzedAt)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-medium text-[#112217] tabular-nums">
                        {n.calories}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                        {n.protein} g
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                        {n.carbs} g
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                        {n.fat} g
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                        {n.fiber} g
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-[#425548] tabular-nums">
                        {n.sugar} g
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onAskAboutEntry(entry)}
                            aria-label={`Ask assistant about ${entry.result.foodName}`}
                            title="Ask Assistant"
                            className="rounded-md p-1.5 text-[#4A5E50] transition-colors hover:bg-[#E9F5EC] hover:text-[#15803D]"
                          >
                            <MessageSquare className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry.id)}
                            aria-label={`Delete ${entry.result.foodName}`}
                            title="Delete entry"
                            className="rounded-md p-1.5 text-[#4A5E50] transition-colors hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
