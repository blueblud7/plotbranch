'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Sparkles } from 'lucide-react';

interface EasyModeSuggestionProps {
  charCount: number;
  charGoal: number;
  isChapterEmpty: boolean;
  onAction: (message: string, action?: string) => void;
}

const SUGGESTIONS = [
  { minPct: 0, maxPct: 5, empty: true, text: '첫 장면을 시작해볼까요?', delay: 10000, action: 'continue',
    message: '이 이야기의 첫 장면을 인상적으로 시작해줘. 독자의 호기심을 끄는 도입부를 작성해.' },
  { minPct: 20, maxPct: 35, empty: false, text: '대화를 추가해보세요', delay: 5000, action: 'dialogue',
    message: '현재 상황에서 자연스러운 캐릭터 대화 장면을 추가해줘.' },
  { minPct: 45, maxPct: 60, empty: false, text: '갈등을 고조시켜보세요', delay: 5000,
    message: '현재 장면의 긴장감과 갈등을 고조시키는 내용을 이어써줘.' },
];

export default function EasyModeSuggestion({
  charCount,
  charGoal,
  isChapterEmpty,
  onAction,
}: EasyModeSuggestionProps) {
  const [visible, setVisible] = useState(false);
  const [currentSuggestion, setCurrentSuggestion] = useState<typeof SUGGESTIONS[0] | null>(null);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  const lastCharCountRef = useRef(charCount);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout>>();

  const pct = charGoal > 0 ? (charCount / charGoal) * 100 : 0;

  // Find matching suggestion
  useEffect(() => {
    const match = SUGGESTIONS.find((s, i) => {
      if (dismissed.has(i)) return false;
      if (s.empty && !isChapterEmpty) return false;
      if (!s.empty && isChapterEmpty) return false;
      return pct >= s.minPct && pct <= s.maxPct;
    });

    if (match && match !== currentSuggestion) {
      setVisible(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setCurrentSuggestion(match);
        setVisible(true);
      }, match.delay);
    } else if (!match) {
      setVisible(false);
      setCurrentSuggestion(null);
    }

    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [pct, isChapterEmpty, dismissed, currentSuggestion]);

  // Idle detection: if no typing for 30s, show a hint
  useEffect(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    lastCharCountRef.current = charCount;

    if (!isChapterEmpty && pct < 100) {
      idleTimerRef.current = setTimeout(() => {
        if (!visible) {
          setCurrentSuggestion({
            minPct: 0, maxPct: 100, empty: false, delay: 0,
            text: '막혔나요? AI가 다음 내용을 제안해드릴게요',
            action: 'continue',
            message: '현재 내용에 이어서 자연스럽게 다음 내용을 써줘.',
          });
          setVisible(true);
        }
      }, 30000);
    }

    return () => { if (idleTimerRef.current) clearTimeout(idleTimerRef.current); };
  }, [charCount, isChapterEmpty, pct, visible]);

  if (!visible || !currentSuggestion) return null;

  const handleClick = () => {
    onAction(currentSuggestion.message, currentSuggestion.action);
    setVisible(false);
    const idx = SUGGESTIONS.indexOf(currentSuggestion);
    if (idx >= 0) setDismissed((prev) => new Set(prev).add(idx));
  };

  const handleDismiss = () => {
    setVisible(false);
    const idx = SUGGESTIONS.indexOf(currentSuggestion);
    if (idx >= 0) setDismissed((prev) => new Set(prev).add(idx));
  };

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-accent-50 dark:bg-accent-900/30 border border-accent-200 dark:border-accent-800 rounded-xl shadow-md">
        <Sparkles size={14} className="text-accent-500 shrink-0" />
        <button
          onClick={handleClick}
          className="text-sm text-accent-700 dark:text-accent-300 font-medium hover:underline"
        >
          {currentSuggestion.text}
        </button>
        <button
          onClick={handleDismiss}
          className="p-0.5 text-accent-400 hover:text-accent-600 dark:hover:text-accent-200 transition"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
}
