export interface NutritionValues {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
}

export interface AlternativeSuggestion {
  name: string;
  reason: string;
  estimatedCalorieDiff: string;
}

export interface HealthInsight {
  title: string;
  detail: string;
  tone: 'positive' | 'caution' | 'neutral';
}

export interface IngredientItem {
  name: string;
  estimatedAmount: string;
}

export interface FoodAnalysisResult {
  isFood: boolean;
  foodName: string;
  mealCategory: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Beverage' | 'Other';
  confidencePercent: number;
  confidenceLabel: 'High' | 'Moderate' | 'Low';
  confidenceNote: string;
  estimatedPortion: string;
  needsPortionClarification: boolean;
  portionPrompt: string;
  estimateRangeNote: string;
  nutrition: NutritionValues;
  ingredients: IngredientItem[];
  healthInsights: HealthInsight[];
  healthierAlternatives: AlternativeSuggestion[];
  nonFoodMessage?: string;
}

export interface MealHistoryEntry {
  id: string;
  analyzedAt: string;
  imageDataUrl: string;
  portionMultiplier: number;
  userPortionNote: string;
  baseNutrition: NutritionValues;
  result: FoodAnalysisResult;
  isDemoSample?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type AppView = 'analyze' | 'dashboard' | 'assistant' | 'history';

export const DAILY_REFERENCE = {
  calories: 2000,
  protein: 50,
  carbs: 275,
  fat: 78,
  fiber: 28,
  sugar: 50,
} as const;
