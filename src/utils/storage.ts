import type { ChatMessage, MealHistoryEntry, NutritionValues } from '../types/nutrition';

const HISTORY_KEY = 'nutrilens_meal_history_v1';
const CHAT_KEY = 'nutrilens_chat_history_v1';

export function roundNutrient(value: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  return Math.round((Number.isFinite(value) ? value : 0) * factor) / factor;
}

export function scaleNutrition(base: NutritionValues, multiplier: number): NutritionValues {
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  return {
    calories: Math.round(base.calories * safeMult),
    protein: roundNutrient(base.protein * safeMult),
    carbs: roundNutrient(base.carbs * safeMult),
    fat: roundNutrient(base.fat * safeMult),
    fiber: roundNutrient(base.fiber * safeMult),
    sugar: roundNutrient(base.sugar * safeMult),
  };
}

export function loadMealHistory(): MealHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMealHistory(entries: MealHistoryEntry[]): boolean {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, 60)));
    return true;
  } catch {
    // If storage quota is tight, strip thumbnails from oldest entries and retry once
    try {
      const compact = entries.slice(0, 40).map((entry, idx) =>
        idx > 12 ? { ...entry, imageDataUrl: '' } : entry
      );
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadChatHistory(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: ChatMessage[]): void {
  try {
    window.localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-50)));
  } catch {
    // Ignore storage quota issues for chat transcript
  }
}

export function formatAnalysisDate(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatAnalysisDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportHistoryToCsv(entries: MealHistoryEntry[]): void {
  const headers = [
    'Date',
    'Food Name',
    'Category',
    'Estimated Portion',
    'Portion Multiplier',
    'Confidence (%)',
    'Calories (kcal - AI Est.)',
    'Protein (g - AI Est.)',
    'Carbohydrates (g - AI Est.)',
    'Fat (g - AI Est.)',
    'Fiber (g - AI Est.)',
    'Sugar (g - AI Est.)',
  ];

  const rows = entries.map((entry) => {
    const n = entry.result.nutrition;
    return [
      entry.analyzedAt,
      entry.result.foodName,
      entry.result.mealCategory,
      entry.result.estimatedPortion,
      entry.portionMultiplier,
      entry.result.confidencePercent,
      n.calories,
      n.protein,
      n.carbs,
      n.fat,
      n.fiber,
      n.sugar,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nutrilens-meal-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
