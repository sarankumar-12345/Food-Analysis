import { useEffect, useState } from 'react';
import {
  BarChart3,
  Camera,
  History,
  Leaf,
  Menu,
  MessageSquare,
  X,
} from 'lucide-react';
import { AnalyzeView } from './components/AnalyzeView';
import { AssistantView } from './components/AssistantView';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { MealReportBody } from './components/MealReportBody';
import { SafeImage } from './components/SafeImage';
import { createThumbnailDataUrl } from './data/samples';
import type {
  AppView,
  ChatMessage,
  FoodAnalysisResult,
  MealHistoryEntry,
} from './types/nutrition';
import {
  formatAnalysisDateTime,
  loadChatHistory,
  loadMealHistory,
  saveChatHistory,
  saveMealHistory,
  scaleNutrition,
} from './utils/storage';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof Camera }> = [
  { id: 'analyze', label: 'Analyze Meal', icon: Camera },
  { id: 'dashboard', label: 'Overview', icon: BarChart3 },
  { id: 'assistant', label: 'Assistant', icon: MessageSquare },
  { id: 'history', label: 'History', icon: History },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('analyze');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [history, setHistory] = useState<MealHistoryEntry[]>(() => loadMealHistory());
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [nonFoodEntry, setNonFoodEntry] = useState<MealHistoryEntry | null>(null);
  const [inspectedEntryId, setInspectedEntryId] = useState<string | null>(null);
  const [contextMealId, setContextMealId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => loadChatHistory());

  useEffect(() => {
    saveMealHistory(history);
  }, [history]);

  useEffect(() => {
    saveChatHistory(chatMessages);
  }, [chatMessages]);

  const activeEntry = nonFoodEntry ?? (history.find((e) => e.id === activeEntryId) ?? null);
  const inspectedEntry = history.find((e) => e.id === inspectedEntryId) ?? null;
  const contextMeal = history.find((e) => e.id === contextMealId) ?? null;

  const handleAnalysisComplete = async (
    result: FoodAnalysisResult,
    imageDataUrl: string,
    portionNote: string
  ) => {
    const thumb = imageDataUrl ? await createThumbnailDataUrl(imageDataUrl, 360) : '';
    const newEntry: MealHistoryEntry = {
      id: `meal-${Date.now()}`,
      analyzedAt: new Date().toISOString(),
      imageDataUrl: thumb,
      portionMultiplier: 1,
      userPortionNote: portionNote,
      baseNutrition: { ...result.nutrition },
      result,
    };

    if (result.isFood) {
      setNonFoodEntry(null);
      setHistory((prev) => [newEntry, ...prev]);
      setActiveEntryId(newEntry.id);
      setContextMealId(newEntry.id);
    } else {
      setActiveEntryId(null);
      setNonFoodEntry(newEntry);
    }
  };

  const handleUpdateMultiplier = (entryId: string, multiplier: number) => {
    setHistory((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry;
        return {
          ...entry,
          portionMultiplier: multiplier,
          result: {
            ...entry.result,
            nutrition: scaleNutrition(entry.baseNutrition, multiplier),
          },
        };
      })
    );
  };

  const handleDeleteEntry = (id: string) => {
    setHistory((prev) => prev.filter((e) => e.id !== id));
    if (activeEntryId === id) setActiveEntryId(null);
    if (inspectedEntryId === id) setInspectedEntryId(null);
    if (contextMealId === id) setContextMealId(null);
  };

  const handleClearAll = () => {
    setHistory([]);
    setActiveEntryId(null);
    setInspectedEntryId(null);
    setContextMealId(null);
  };

  const handleAskAboutEntry = (entry: MealHistoryEntry) => {
    setContextMealId(entry.id);
    setInspectedEntryId(null);
    setActiveView('assistant');
  };

  const navigate = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeView)?.label || 'Analyze Meal';

  return (
    <div className="flex min-h-screen bg-[#F6F9F6] text-[#112217]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-[#DDE6DE] bg-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#E6EDE7] px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#15803D] text-white">
            <Leaf className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-[#112217] whitespace-nowrap">
            NutriLens
          </span>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#E9F5EC] text-[#15803D]'
                    : 'text-[#425548] hover:bg-[#F4F8F4] hover:text-[#112217]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={isActive ? 2.1 : 1.8} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'history' && history.length > 0 ? (
                  <span className="font-mono text-xs text-[#5E7264] tabular-nums">
                    {history.length}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E6EDE7] p-4 text-[11px] leading-relaxed text-[#5E7264]">
          <p className="font-semibold text-[#112217]">Estimate Notice</p>
          <p className="mt-1">
            Nutrition figures are AI-estimated from food photos, not verified clinical or lab measurements. History is saved locally in your browser.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-[#DDE6DE] bg-white shadow-lg">
            <div className="flex h-16 items-center justify-between border-b border-[#E6EDE7] px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#15803D] text-white">
                  <Leaf className="h-4 w-4" strokeWidth={2.2} />
                </div>
                <span className="font-display text-lg font-bold tracking-tight text-[#112217]">
                  NutriLens
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-md p-1.5 text-[#4A5E50] hover:bg-[#EFF5F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#E9F5EC] text-[#15803D]'
                        : 'text-[#425548] hover:bg-[#F4F8F4] hover:text-[#112217]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'history' && history.length > 0 ? (
                      <span className="font-mono text-xs text-[#5E7264] tabular-nums">
                        {history.length}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#DDE6DE] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-[#425548] hover:bg-[#EFF5F0] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="font-semibold text-[#112217] whitespace-nowrap lg:hidden">
                NutriLens
              </span>
              <span className="text-[#9AB09F] lg:hidden" aria-hidden="true">
                /
              </span>
              <span className="truncate font-medium text-[#425548] whitespace-nowrap">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setNonFoodEntry(null);
                setActiveEntryId(null);
                navigate('analyze');
              }}
              className="whitespace-nowrap rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
            >
              New Analysis
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeView === 'analyze' ? (
            <AnalyzeView
              activeEntry={activeEntry}
              onAnalysisComplete={handleAnalysisComplete}
              onUpdateActiveMultiplier={(mult) => {
                if (activeEntry) {
                  handleUpdateMultiplier(activeEntry.id, mult);
                }
              }}
              onAskAssistant={() => {
                if (activeEntry) setContextMealId(activeEntry.id);
                setActiveView('assistant');
              }}
            />
          ) : activeView === 'dashboard' ? (
            <DashboardView
              entries={history}
              onGoAnalyze={() => navigate('analyze')}
              onGoHistory={() => navigate('history')}
              onInspectEntry={(entry) => setInspectedEntryId(entry.id)}
            />
          ) : activeView === 'assistant' ? (
            <AssistantView
              messages={chatMessages}
              onMessagesChange={setChatMessages}
              contextMeal={contextMeal}
              onClearContextMeal={() => setContextMealId(null)}
            />
          ) : (
            <HistoryView
              entries={history}
              onInspectEntry={(entry) => setInspectedEntryId(entry.id)}
              onDeleteEntry={handleDeleteEntry}
              onClearAll={handleClearAll}
              onAskAboutEntry={handleAskAboutEntry}
              onGoAnalyze={() => navigate('analyze')}
            />
          )}
        </main>
      </div>

      {/* History / Dashboard Meal Report Detail Modal */}
      {inspectedEntry ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Analysis report for ${inspectedEntry.result.foodName}`}
          onClick={() => setInspectedEntryId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-[#DDE6DE] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between gap-4 border-b border-[#E6EDE7] pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <SafeImage
                  src={inspectedEntry.imageDataUrl}
                  alt={inspectedEntry.result.foodName}
                  className="h-12 w-12 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <div className="text-xs text-[#5E7264]">
                    Saved analysis · {formatAnalysisDateTime(inspectedEntry.analyzedAt)}
                  </div>
                  <div className="truncate text-sm font-semibold text-[#112217]">
                    {inspectedEntry.result.foodName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedEntryId(null)}
                aria-label="Close report"
                className="rounded-lg p-2 text-[#4A5E50] transition-colors hover:bg-[#EFF5F0] hover:text-[#112217]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <MealReportBody
              result={inspectedEntry.result}
              portionMultiplier={inspectedEntry.portionMultiplier}
              onMultiplierChange={(mult) => handleUpdateMultiplier(inspectedEntry.id, mult)}
              onAskAssistant={() => handleAskAboutEntry(inspectedEntry)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
