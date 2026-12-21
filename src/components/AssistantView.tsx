import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Leaf, Loader2, Send, Trash2, X } from 'lucide-react';
import type { ChatMessage, MealHistoryEntry } from '../types/nutrition';

interface AssistantViewProps {
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  contextMeal: MealHistoryEntry | null;
  onClearContextMeal: () => void;
}

const STARTER_QUESTIONS = [
  'How can I make this meal higher in fiber without adding many calories?',
  'What are balanced breakfast ideas with at least 20 g of protein?',
  'How reliable are calorie estimates taken from food photos?',
  'Suggest simple healthy swaps for refined carbs at dinner.',
];

function renderSafeFormattedText(text: string) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyBase: number) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`list-${keyBase}`} className="my-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (/^[-*•]\s+/.test(line)) {
      listItems.push(line.replace(/^[-*•]\s+/, ''));
    } else if (/^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s+/, ''));
    } else {
      flushList(idx);
      blocks.push(
        <p key={`p-${idx}`} className="my-1.5 text-sm leading-relaxed first:mt-0 last:mb-0">
          {renderInlineBold(line)}
        </p>
      );
    }
  });
  flushList(lines.length);
  return blocks;
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#112217]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AssistantView({
  messages,
  onMessagesChange,
  contextMeal,
  onClearContextMeal,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const sendMessage = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isStreaming) return;

    setErrorMsg('');
    setInput('');

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    const assistantId = `assistant-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    onMessagesChange([...nextHistory, placeholderMsg]);
    setIsStreaming(true);

    try {
      const mealContext =
        contextMeal && contextMeal.result.isFood
          ? {
              foodName: contextMeal.result.foodName,
              estimatedPortion: contextMeal.result.estimatedPortion,
              calories: contextMeal.result.nutrition.calories,
              protein: contextMeal.result.nutrition.protein,
              carbs: contextMeal.result.nutrition.carbs,
              fat: contextMeal.result.nutrition.fat,
              fiber: contextMeal.result.nutrition.fiber,
              sugar: contextMeal.result.nutrition.sugar,
              ingredients: contextMeal.result.ingredients.map((i) => i.name),
            }
          : null;

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          mealContext,
        }),
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload?.error || 'Could not reach the nutrition assistant.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response unavailable.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const event = JSON.parse(jsonStr) as {
              delta?: string;
              error?: string;
              done?: boolean;
            };
            if (event.error) {
              throw new Error(event.error);
            }
            if (event.delta) {
              accumulated += event.delta;
              onMessagesChange([
                ...nextHistory,
                { ...placeholderMsg, text: accumulated },
              ]);
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
              throw parseErr;
            }
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error('No reply received from the nutrition assistant. Please try again.');
      }
    } catch (err) {
      onMessagesChange(nextHistory);
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong sending your question.'
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[540px] flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#112217]">Nutrition assistant</h2>
          <p className="mt-1 text-sm text-[#4A5E50]">
            Ask questions about balanced meals, food swaps, macronutrients, and healthy eating habits.
          </p>
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={() => onMessagesChange([])}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDE6DE] bg-white px-3 py-1.5 text-xs font-medium text-[#4A5E50] transition-colors hover:bg-[#EFF5F0] hover:text-[#112217]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </button>
        ) : null}
      </div>

      {/* Main Chat Container */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-[#DDE6DE] bg-white">
        {/* Optional Meal Context Bar */}
        {contextMeal && contextMeal.result.isFood ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDE7] bg-[#F4F9F5] px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#112217]">
              <Leaf className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
              <span>
                Context attached: <strong>{contextMeal.result.foodName}</strong>
                <span className="text-[#5E7264]">
                  {' '}
                  · {contextMeal.result.nutrition.calories} kcal est. · {contextMeal.result.nutrition.protein} g protein
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={onClearContextMeal}
              className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#4A5E50] transition-colors hover:text-[#112217]"
            >
              <X className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>
        ) : null}

        {/* Scrollable Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-6">
          {messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E9F5EC] text-[#15803D]">
                <Leaf className="h-5 w-5" strokeWidth={1.8} />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#112217]">
                Ask anything about your food or diet
              </h3>
              <p className="mt-1.5 text-sm text-[#4A5E50]">
                Get practical ideas for healthier swaps, portion guidance, fiber and protein balance, and interpreting your meal estimates.
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded-lg border border-[#E2EAE3] bg-[#F8FBF8] px-3.5 py-3 text-left text-xs leading-relaxed text-[#112217] transition-colors hover:border-[#15803D] hover:bg-[#EFF5F0]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-[#15803D] text-white'
                        : 'border border-[#E6EDE7] bg-[#F8FBF8] text-[#1F3124]'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="text-sm leading-relaxed">{msg.text}</p>
                    ) : msg.text ? (
                      renderSafeFormattedText(msg.text)
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-[#5E7264]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
                        Thinking…
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Error notice */}
        {errorMsg ? (
          <div className="mx-5 mb-2 flex items-start gap-2 rounded-lg border border-[#F3C6C6] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-[#E6EDE7] bg-white px-4 py-3"
        >
          <div className="mx-auto flex max-w-3xl items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about calories, balanced meals, ingredients, or healthy swaps…"
              aria-label="Ask the nutrition assistant"
              disabled={isStreaming}
              className="min-w-0 flex-1 rounded-lg border border-[#D4DFD5] bg-[#FAFCFA] px-3.5 py-2.5 text-sm text-[#112217] placeholder:text-[#738679] focus:border-[#15803D] focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isStreaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send
            </button>
          </div>
          <p className="mx-auto mt-2 max-w-3xl text-[11px] text-[#5E7264]">
            Responses provide general educational nutrition information, not medical diagnosis or treatment.
          </p>
        </form>
      </div>
    </div>
  );
}
