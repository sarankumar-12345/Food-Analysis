import { useEffect, useRef, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { DAILY_REFERENCE, type MealHistoryEntry, type NutritionValues } from '../types/nutrition';

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip
);

const CHART_FONT = '"DM Sans", system-ui, -apple-system, sans-serif';
const MONO_FONT = '"JetBrains Mono", ui-monospace, monospace';

const MACRO_COLORS = {
  protein: '#15803D',
  carbs: '#0F766E',
  fat: '#CA8A04',
  fiber: '#4D7C0F',
  sugar: '#DC2626',
};

interface MacroDoughnutChartProps {
  nutrition: NutritionValues;
  title?: string;
  height?: number;
}

export function MacroDoughnutChart({
  nutrition,
  title = 'Calorie share by macro',
  height = 220,
}: MacroDoughnutChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const proteinKcal = Math.max(0, Math.round(nutrition.protein * 4));
  const carbsKcal = Math.max(0, Math.round(nutrition.carbs * 4));
  const fatKcal = Math.max(0, Math.round(nutrition.fat * 9));
  const macroTotalKcal = Math.max(1, proteinKcal + carbsKcal + fatKcal);

  const pct = (val: number) => Math.round((val / macroTotalKcal) * 100);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Protein', 'Carbohydrates', 'Fat'],
        datasets: [
          {
            data: [proteinKcal, carbsKcal, fatKcal],
            backgroundColor: [MACRO_COLORS.protein, MACRO_COLORS.carbs, MACRO_COLORS.fat],
            borderColor: '#FFFFFF',
            borderWidth: 2,
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#112217',
            titleFont: { family: CHART_FONT, size: 12, weight: 'bold' },
            bodyFont: { family: MONO_FONT, size: 12 },
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const value = Number(ctx.raw) || 0;
                const share = Math.round((value / macroTotalKcal) * 100);
                return ` ${value} kcal (${share}%)`;
              },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [proteinKcal, carbsKcal, fatKcal, macroTotalKcal]);

  const legendItems = [
    { label: 'Protein', grams: nutrition.protein, kcal: proteinKcal, share: pct(proteinKcal), color: MACRO_COLORS.protein },
    { label: 'Carbs', grams: nutrition.carbs, kcal: carbsKcal, share: pct(carbsKcal), color: MACRO_COLORS.carbs },
    { label: 'Fat', grams: nutrition.fat, kcal: fatKcal, share: pct(fatKcal), color: MACRO_COLORS.fat },
  ];

  return (
    <div className="flex flex-col">
      <h4 className="text-sm font-semibold text-[#112217]">{title}</h4>
      <p className="mt-0.5 text-xs text-[#5E7264]">Based on 4 kcal/g protein & carbs, 9 kcal/g fat</p>
      <div className="relative mt-4 w-full" style={{ height }}>
        <canvas ref={canvasRef} aria-label={title} role="img" />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-medium tracking-tight text-[#112217] tabular-nums">
            {nutrition.calories}
          </span>
          <span className="text-[11px] font-medium text-[#5E7264]">kcal est.</span>
        </div>
      </div>
      <div className="mt-4 space-y-2 border-t border-[#E6EDE7] pt-3">
        {legendItems.map((item) => (
          <div key={item.label} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#425548]">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </div>
            <div className="font-mono text-[#112217] tabular-nums">
              {item.grams} g <span className="text-[#5E7264]">· {item.share}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface NutrientBarChartProps {
  nutrition: NutritionValues;
}

export function NutrientBarChart({ nutrition }: NutrientBarChartProps) {
  const [mode, setMode] = useState<'grams' | 'daily'>('grams');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const labels = ['Protein', 'Carbohydrates', 'Fat', 'Fiber', 'Sugar'];
    const rawValues = [
      nutrition.protein,
      nutrition.carbs,
      nutrition.fat,
      nutrition.fiber,
      nutrition.sugar,
    ];
    const dailyPctValues = [
      Math.round((nutrition.protein / DAILY_REFERENCE.protein) * 100),
      Math.round((nutrition.carbs / DAILY_REFERENCE.carbs) * 100),
      Math.round((nutrition.fat / DAILY_REFERENCE.fat) * 100),
      Math.round((nutrition.fiber / DAILY_REFERENCE.fiber) * 100),
      Math.round((nutrition.sugar / DAILY_REFERENCE.sugar) * 100),
    ];

    const data = mode === 'grams' ? rawValues : dailyPctValues;

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: mode === 'grams' ? 'Estimated grams (g)' : '% of 2,000 kcal Daily Ref.',
            data,
            backgroundColor: [
              MACRO_COLORS.protein,
              MACRO_COLORS.carbs,
              MACRO_COLORS.fat,
              MACRO_COLORS.fiber,
              MACRO_COLORS.sugar,
            ],
            borderRadius: 6,
            borderSkipped: false,
            barThickness: 22,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#112217',
            titleFont: { family: CHART_FONT, size: 12, weight: 'bold' },
            bodyFont: { family: MONO_FONT, size: 12 },
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const idx = ctx.dataIndex;
                return mode === 'grams'
                  ? ` ${rawValues[idx]} g (${dailyPctValues[idx]}% DV)`
                  : ` ${dailyPctValues[idx]}% DV (${rawValues[idx]} g)`;
              },
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: '#EBF1EC' },
            border: { display: false },
            ticks: {
              color: '#5E7264',
              font: { family: MONO_FONT, size: 11 },
              callback: (value) => (mode === 'grams' ? `${value}g` : `${value}%`),
            },
          },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: '#112217',
              font: { family: CHART_FONT, size: 12, weight: 500 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [nutrition, mode]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[#112217]">Nutrient profile</h4>
          <p className="mt-0.5 text-xs text-[#5E7264]">
            {mode === 'grams' ? 'Estimated weight in grams' : 'Share of a general 2,000 kcal reference'}
          </p>
        </div>
        <div
          role="group"
          aria-label="Chart unit toggle"
          className="inline-flex items-center gap-0.5 rounded-lg bg-[#EFF5F0] p-0.5"
        >
          <button
            type="button"
            onClick={() => setMode('grams')}
            className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === 'grams'
                ? 'bg-white text-[#112217] shadow-xs'
                : 'text-[#4A5E50] hover:text-[#112217]'
            }`}
          >
            Grams
          </button>
          <button
            type="button"
            onClick={() => setMode('daily')}
            className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === 'daily'
                ? 'bg-white text-[#112217] shadow-xs'
                : 'text-[#4A5E50] hover:text-[#112217]'
            }`}
          >
            % Daily Ref
          </button>
        </div>
      </div>

      <div className="mt-4 w-full flex-1" style={{ minHeight: 230 }}>
        <canvas ref={canvasRef} aria-label="Nutrient profile bar chart" role="img" />
      </div>

      <div className="mt-3 border-t border-[#E6EDE7] pt-3 text-[11px] text-[#5E7264]">
        Reference targets: 50g protein · 275g carbs · 78g fat · 28g fiber · 50g sugar per 2,000 kcal day.
      </div>
    </div>
  );
}

interface HistoryTrendChartProps {
  entries: MealHistoryEntry[];
}

export function HistoryTrendChart({ entries }: HistoryTrendChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || entries.length === 0) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const recent = [...entries].slice(0, 12).reverse();
    const labels = recent.map((item) => {
      const name = item.result.foodName;
      return name.length > 14 ? `${name.slice(0, 13)}…` : name;
    });
    const calories = recent.map((item) => item.result.nutrition.calories);
    const protein = recent.map((item) => item.result.nutrition.protein);

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Calories (kcal)',
            data: calories,
            backgroundColor: '#15803D',
            borderRadius: 6,
            borderSkipped: false,
            yAxisID: 'y',
            maxBarThickness: 36,
          },
          {
            type: 'line',
            label: 'Protein (g)',
            data: protein,
            borderColor: '#0F766E',
            backgroundColor: '#0F766E',
            borderWidth: 2,
            pointRadius: 3.5,
            pointHoverRadius: 5,
            tension: 0.3,
            yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              color: '#425548',
              font: { family: CHART_FONT, size: 12 },
            },
          },
          tooltip: {
            backgroundColor: '#112217',
            titleFont: { family: CHART_FONT, size: 12, weight: 'bold' },
            bodyFont: { family: MONO_FONT, size: 12 },
            padding: 10,
            cornerRadius: 8,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: '#5E7264',
              font: { family: CHART_FONT, size: 11 },
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: '#EBF1EC' },
            border: { display: false },
            title: {
              display: true,
              text: 'kcal',
              color: '#5E7264',
              font: { family: MONO_FONT, size: 11 },
            },
            ticks: {
              color: '#5E7264',
              font: { family: MONO_FONT, size: 11 },
            },
          },
          y1: {
            position: 'right',
            beginAtZero: true,
            grid: { display: false },
            border: { display: false },
            title: {
              display: true,
              text: 'protein (g)',
              color: '#0F766E',
              font: { family: MONO_FONT, size: 11 },
            },
            ticks: {
              color: '#0F766E',
              font: { family: MONO_FONT, size: 11 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [entries]);

  return (
    <div className="relative h-[280px] w-full">
      <canvas ref={canvasRef} aria-label="Calories and protein across analyzed meals" role="img" />
    </div>
  );
}
