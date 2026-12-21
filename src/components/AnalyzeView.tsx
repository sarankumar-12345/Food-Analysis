import { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  SAMPLE_DISHES,
  blobToCompressedDataUrl,
  urlToCompressedDataUrl,
  type SampleDish,
} from '../data/samples';
import type { FoodAnalysisResult, MealHistoryEntry } from '../types/nutrition';
import { MealReportBody } from './MealReportBody';
import { SafeImage } from './SafeImage';

interface AnalyzeViewProps {
  activeEntry: MealHistoryEntry | null;
  onAnalysisComplete: (
    result: FoodAnalysisResult,
    imageDataUrl: string,
    portionNote: string
  ) => void;
  onUpdateActiveMultiplier: (multiplier: number) => void;
  onAskAssistant: () => void;
}

const PORTION_PRESETS = ['Small (½ plate)', 'Standard (1 plate)', 'Large (1½ plate)'];

export function AnalyzeView({
  activeEntry,
  onAnalysisComplete,
  onUpdateActiveMultiplier,
  onAskAssistant,
}: AnalyzeViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [portionSize, setPortionSize] = useState<string>('');
  const [mealContext, setMealContext] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const handleFile = async (file: File) => {
    setErrorMsg('');
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    try {
      const processed = await blobToCompressedDataUrl(file);
      setPreviewUrl(processed.dataUrl);
      setImageBase64(processed.base64);
      setMimeType(processed.mimeType);
      setSelectedSampleId(null);
    } catch {
      setErrorMsg('Could not read the selected image file. Please try another photo.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleSelectSample = async (sample: SampleDish) => {
    setErrorMsg('');
    setSelectedSampleId(sample.id);
    setPortionSize(sample.suggestedPortion);
    setMealContext('');
    setPreviewUrl(sample.imageUrl);
    try {
      const processed = await urlToCompressedDataUrl(sample.imageUrl);
      setImageBase64(processed.base64);
      setMimeType(processed.mimeType);
    } catch {
      setErrorMsg('Could not load the sample photo. Please upload an image from your device.');
    }
  };

  const runAnalysis = async (
    base64ToSend: string,
    mimeToSend: string,
    dataUrlToSave: string,
    portionToSend: string,
    contextToSend: string,
    reanalyzing = false
  ) => {
    setErrorMsg('');
    if (reanalyzing) {
      setIsReanalyzing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const response = await fetch('/api/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64ToSend,
          mimeType: mimeToSend,
          portionSize: portionToSend.trim(),
          mealContext: contextToSend.trim(),
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not analyze this image right now.');
      }
      if (!payload?.analysis) {
        throw new Error('The server returned an incomplete response. Please try again.');
      }

      onAnalysisComplete(payload.analysis as FoodAnalysisResult, dataUrlToSave, portionToSend.trim());
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong while analyzing the meal.'
      );
    } finally {
      setIsLoading(false);
      setIsReanalyzing(false);
    }
  };

  const handleAnalyzeClick = async () => {
    if (!previewUrl) {
      setErrorMsg('Please upload a food photo or choose a sample meal first.');
      return;
    }

    let b64 = imageBase64;
    let mime = mimeType;
    let saveUrl = previewUrl;
    if (!b64) {
      try {
        const processed = await urlToCompressedDataUrl(previewUrl);
        b64 = processed.base64;
        mime = processed.mimeType;
        saveUrl = processed.dataUrl;
        setImageBase64(b64);
        setMimeType(mime);
      } catch {
        setErrorMsg('Could not prepare image for analysis. Please re-upload the file.');
        return;
      }
    } else if (previewUrl.startsWith('/src/')) {
      try {
        const processed = await urlToCompressedDataUrl(previewUrl);
        saveUrl = processed.dataUrl;
      } catch {
        saveUrl = previewUrl;
      }
    }

    await runAnalysis(b64, mime, saveUrl, portionSize, mealContext, false);
  };

  const handleReanalyzeWithPortion = async (newPortionText: string) => {
    setPortionSize(newPortionText);
    const sourceUrl = imageBase64
      ? `data:${mimeType};base64,${imageBase64}`
      : activeEntry?.imageDataUrl || previewUrl;

    if (!sourceUrl) return;
    const b64 =
      imageBase64 || sourceUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
    const mime = imageBase64 ? mimeType : 'image/jpeg';

    await runAnalysis(b64, mime, sourceUrl, newPortionText, mealContext, true);
  };

  const handleQuickSampleAnalyze = async () => {
    const first = SAMPLE_DISHES[0];
    setErrorMsg('');
    setSelectedSampleId(first.id);
    setPortionSize(first.suggestedPortion);
    setPreviewUrl(first.imageUrl);
    try {
      const processed = await urlToCompressedDataUrl(first.imageUrl);
      setImageBase64(processed.base64);
      setMimeType(processed.mimeType);
      await runAnalysis(
        processed.base64,
        processed.mimeType,
        processed.dataUrl,
        first.suggestedPortion,
        '',
        false
      );
    } catch {
      setErrorMsg('Could not load the sample meal image.');
    }
  };

  const handleReset = () => {
    setPreviewUrl('');
    setImageBase64('');
    setSelectedSampleId(null);
    setPortionSize('');
    setMealContext('');
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Page Intro */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#112217]">
            Analyze a meal
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#4A5E50]">
            Upload a food photograph to receive AI-estimated calories, macronutrients, Chart.js reports, ingredients, and healthier alternatives.
          </p>
        </div>
        <div className="text-xs text-[#5E7264]">
          Image results are estimates · Confirm portion size when unsure
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Upload & Portion Controls */}
        <section
          aria-label="Food image upload"
          className="rounded-xl border border-[#DDE6DE] bg-white p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#112217]">Meal photo</h3>
            {previewUrl ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[#4A5E50] transition-colors hover:text-[#112217]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            ) : null}
          </div>

          {/* Dropzone / Preview */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative mt-3 overflow-hidden rounded-lg border border-dashed transition-colors ${
              isDragging
                ? 'border-[#15803D] bg-[#E9F5EC]'
                : previewUrl
                  ? 'border-[#D4DFD5] bg-[#F6F9F6]'
                  : 'border-[#C5D5C7] bg-[#F7FAF7] hover:border-[#15803D]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
              className="sr-only"
              id="food-image-input"
            />

            {previewUrl ? (
              <div className="relative aspect-[4/3] w-full">
                <SafeImage
                  src={previewUrl}
                  alt="Selected meal preview"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-white">
                      {selectedSampleId
                        ? SAMPLE_DISHES.find((s) => s.id === selectedSampleId)?.label
                        : 'Ready for analysis'}
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="pointer-events-auto whitespace-nowrap rounded-md bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#112217] transition-colors hover:bg-white"
                    >
                      Replace photo
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor="food-image-input"
                className="flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center px-6 text-center"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F5EC] text-[#15803D]">
                  <Upload className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#112217]">
                  Drop a food image here, or browse
                </p>
                <p className="mt-1 text-xs text-[#5E7264]">
                  Supports JPG, PNG, or WebP · Well-lit overhead photos work best
                </p>
              </label>
            )}
          </div>

          {/* Portion & Context Inputs */}
          <div className="mt-5 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="portion-size-input"
                  className="text-xs font-semibold text-[#112217]"
                >
                  Portion size <span className="font-normal text-[#5E7264]">(optional, improves accuracy)</span>
                </label>
              </div>
              <input
                id="portion-size-input"
                type="text"
                value={portionSize}
                onChange={(e) => setPortionSize(e.target.value)}
                placeholder="e.g. 1 medium bowl (~350 g) or 2 slices"
                className="mt-1.5 w-full rounded-lg border border-[#D4DFD5] bg-white px-3 py-2 text-sm text-[#112217] placeholder:text-[#738679] focus:border-[#15803D] focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PORTION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPortionSize(preset)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      portionSize === preset
                        ? 'bg-[#E9F5EC] text-[#15803D]'
                        : 'bg-[#F4F7F4] text-[#425548] hover:bg-[#E9F5EC] hover:text-[#112217]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="meal-context-input"
                className="text-xs font-semibold text-[#112217]"
              >
                Preparation notes <span className="font-normal text-[#5E7264]">(optional)</span>
              </label>
              <input
                id="meal-context-input"
                type="text"
                value={mealContext}
                onChange={(e) => setMealContext(e.target.value)}
                placeholder="e.g. grilled in olive oil, vinaigrette on side"
                className="mt-1.5 w-full rounded-lg border border-[#D4DFD5] bg-white px-3 py-2 text-sm text-[#112217] placeholder:text-[#738679] focus:border-[#15803D] focus:outline-none"
              />
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#F3C6C6] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => void handleAnalyzeClick()}
              disabled={isLoading || isReanalyzing}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing meal…
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" />
                  Analyze Food
                </>
              )}
            </button>
          </div>

          {/* Sample Meals Strip */}
          <div className="mt-6 border-t border-[#E6EDE7] pt-5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#112217]">Try a sample meal photo</h4>
              <span className="text-[11px] text-[#5E7264]">Runs live AI analysis</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {SAMPLE_DISHES.map((dish) => {
                const isSelected = selectedSampleId === dish.id;
                return (
                  <button
                    key={dish.id}
                    type="button"
                    onClick={() => void handleSelectSample(dish)}
                    className={`group overflow-hidden rounded-lg border text-left transition-colors ${
                      isSelected
                        ? 'border-[#15803D] bg-[#E9F5EC]/60'
                        : 'border-[#E2EAE3] bg-white hover:border-[#15803D]'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFF5F0]">
                      <SafeImage
                        src={dish.imageUrl}
                        alt={dish.label}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        fallbackLabel={dish.label}
                      />
                    </div>
                    <div className="px-2.5 py-2">
                      <div className="truncate text-xs font-semibold text-[#112217]">
                        {dish.label}
                      </div>
                      <div className="truncate text-[11px] text-[#5E7264]">
                        {dish.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Results / Skeleton / Empty Guidance */}
        <section
          aria-label="Food analysis results"
          className="rounded-xl border border-[#DDE6DE] bg-white p-6 lg:col-span-7"
        >
          {isLoading ? (
            <div className="space-y-6" aria-busy="true">
              <div className="border-b border-[#E6EDE7] pb-5">
                <div className="h-3 w-48 rounded bg-[#EFF5F0]" />
                <div className="mt-2 h-7 w-72 rounded bg-[#E6EFE8]" />
                <div className="mt-2 h-3 w-64 rounded bg-[#EFF5F0]" />
              </div>
              <div className="grid grid-cols-3 gap-4 border-b border-[#E6EDE7] pb-6 lg:grid-cols-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="h-3 w-12 rounded bg-[#EFF5F0]" />
                    <div className="h-6 w-16 rounded bg-[#E6EFE8]" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="h-56 rounded-lg bg-[#F4F8F4]" />
                <div className="h-56 rounded-lg bg-[#F4F8F4]" />
              </div>
              <p className="text-center text-xs text-[#5E7264]">
                Identifying visible ingredients and estimating nutritional ranges…
              </p>
            </div>
          ) : activeEntry ? (
            <MealReportBody
              result={activeEntry.result}
              portionMultiplier={activeEntry.portionMultiplier}
              onMultiplierChange={onUpdateActiveMultiplier}
              onReanalyzeWithPortion={handleReanalyzeWithPortion}
              isReanalyzing={isReanalyzing}
              onAskAssistant={onAskAssistant}
              savedNote="Saved to History"
            />
          ) : (
            <div className="flex min-h-[540px] flex-col justify-between">
              <div>
                <h3 className="text-lg font-semibold text-[#112217]">
                  Your nutritional report will appear here
                </h3>
                <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-[#4A5E50]">
                  Select one of the sample meals on the left or upload your own photo to generate an itemized breakdown with Chart.js visualizations and practical dietary swaps.
                </p>

                <div className="mt-6 overflow-hidden rounded-lg border border-[#E2EAE3]">
                  <div className="aspect-[16/9] w-full bg-[#EFF5F0]">
                    <SafeImage
                      src={SAMPLE_DISHES[0].imageUrl}
                      alt="Sample healthy grilled salmon grain bowl"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F8FBF8] px-5 py-4">
                    <div>
                      <div className="text-sm font-semibold text-[#112217]">
                        See a live analysis on the Salmon Grain Bowl
                      </div>
                      <div className="mt-0.5 text-xs text-[#5E7264]">
                        1 medium bowl (~380 g) · Quinoa, avocado, edamame
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleQuickSampleAnalyze()}
                      className="whitespace-nowrap rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
                    >
                      Analyze Sample Dish
                    </button>
                  </div>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-[#E6EDE7] pt-6 sm:grid-cols-2">
                  <div>
                    <div className="text-xs font-semibold text-[#112217]">01. Food recognition</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A5E50]">
                      Identifies the dish name, meal category, and honest visual confidence level.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#112217]">02. Estimated macros</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A5E50]">
                      Breaks down calories, protein, carbs, fat, fiber, and sugar with uncertainty notes.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#112217]">03. Interactive charts</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A5E50]">
                      Visualizes macro calorie share and nutrient grams against daily reference targets.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#112217]">04. Portion calibration</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A5E50]">
                      Adjust serving multipliers or enter exact grams when photo depth is ambiguous.
                    </p>
                  </div>
                </div>
              </div>

              <p className="mt-8 border-t border-[#E6EDE7] pt-4 text-[11px] text-[#5E7264]">
                NutriLens provides AI-generated nutritional estimates for educational awareness. Values are saved locally in your browser and are not medical advice.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
