'use client';

import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { ChevronUp, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import { streamAIContent } from '@/lib/ai-stream';
import { useEditorStore } from '@/lib/store/editorStore';
import EasyModePreview from './EasyModePreview';

const MAIN_ACTIONS = [
  { id: 'continue', emoji: '▶', label: '이어쓰기', action: 'continue',
    message: '현재 내용에 이어서 자연스럽게 다음 내용을 써줘. 기존 문체와 분위기를 유지해.' },
  { id: 'dialogue', emoji: '💬', label: '대화 추가', action: 'dialogue',
    message: '현재 상황에서 자연스러운 캐릭터 대화 장면을 추가해줘.' },
  { id: 'scene_desc', emoji: '🌿', label: '묘사', action: 'scene_description',
    message: '현재 장면의 배경, 공간, 분위기를 감각적으로 묘사해줘.' },
];

const MORE_ACTIONS = [
  { id: 'tension', emoji: '⚡', label: '갈등 고조',
    message: '현재 장면의 긴장감과 갈등을 고조시키는 내용을 이어써줘.' },
  { id: 'transition', emoji: '🔄', label: '장면 전환',
    message: '현재 장면을 마무리하고 다음 장면으로 자연스럽게 전환하는 내용을 써줘.' },
  { id: 'inner', emoji: '💭', label: '내면 독백',
    message: '주인공의 내면 심리와 감정, 생각을 깊이 있게 묘사해줘.' },
  { id: 'ask', emoji: '❓', label: 'AI에게 질문',
    message: '이 이야기의 다음 전개에 대해 3가지 제안을 해줘. 번호를 매겨서 간단히 설명해줘.' },
];

const CREATIVITY_LABELS: Record<number, { label: string; desc: string; color: string }> = {
  1: { label: '정확', desc: '원문 충실', color: 'text-accent-600 dark:text-accent-400' },
  2: { label: '안정', desc: '자연스럽게', color: 'text-teal-600 dark:text-teal-400' },
  3: { label: '균형', desc: '기본', color: 'text-gray-600 dark:text-gray-400' },
  4: { label: '창의', desc: '상상력', color: 'text-purple-600 dark:text-purple-400' },
  5: { label: '자유', desc: '실험적', color: 'text-pink-600 dark:text-pink-400' },
};

export interface EasyModeFloatingBarHandle {
  triggerAction: (message: string, action?: string) => void;
}

interface EasyModeFloatingBarProps {
  projectId: string;
  chapterId?: string;
  chapterContent?: string;
  charCount: number;
  charGoal: number;
  onInsert: (text: string) => void;
  onNextChapter: () => void;
}

const EasyModeFloatingBar = forwardRef<EasyModeFloatingBarHandle, EasyModeFloatingBarProps>(function EasyModeFloatingBar({
  projectId,
  chapterId,
  chapterContent,
  charCount,
  charGoal,
  onInsert,
  onNextChapter,
}, ref) {
  const { aiCreativity, setAiCreativity } = useEditorStore();
  const [showMore, setShowMore] = useState(false);
  const [showCreativity, setShowCreativity] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [preview, setPreview] = useState('');
  const [lastAction, setLastAction] = useState<{ message: string; action?: string } | null>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const creativityRef = useRef<HTMLDivElement>(null);
  const goalReached = charCount >= charGoal;
  const progress = Math.min(Math.round((charCount / charGoal) * 100), 100);
  const creativityInfo = CREATIVITY_LABELS[aiCreativity] ?? CREATIVITY_LABELS[3];

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setShowMore(false);
      if (creativityRef.current && !creativityRef.current.contains(e.target as Node)) setShowCreativity(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const runAction = async (message: string, action?: string) => {
    if (isStreaming) return;
    setShowMore(false);
    setLastAction({ message, action });
    setPreview('');
    setIsStreaming(true);
    try {
      await streamAIContent(
        { projectId, chapterId, chapterContent, message, action, creativity: aiCreativity },
        (text) => setPreview(text),
      );
    } catch {
      setPreview('생성 중 오류가 발생했습니다.');
    } finally {
      setIsStreaming(false);
    }
  };

  useImperativeHandle(ref, () => ({
    triggerAction: (message: string, action?: string) => runAction(message, action),
  }));

  const handleInsert = () => {
    if (preview) {
      onInsert(preview);
      setPreview('');
      setLastAction(null);
    }
  };

  const handleRegenerate = () => {
    if (lastAction) runAction(lastAction.message, lastAction.action);
  };

  const handleClosePreview = () => {
    setPreview('');
    setLastAction(null);
  };

  return (
    <div className="relative shrink-0">
      {/* Preview panel */}
      <EasyModePreview
        preview={preview}
        isStreaming={isStreaming}
        onInsert={handleInsert}
        onRegenerate={handleRegenerate}
        onClose={handleClosePreview}
      />

      {/* Main bar */}
      <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3">

        {/* Goal reached banner */}
        {goalReached && !isStreaming && !preview && (
          <div className="flex items-center justify-between mb-3 px-3 py-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
            <span className="text-sm text-green-700 dark:text-green-300 font-medium">
              목표 달성!
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => runAction(MAIN_ACTIONS[0].message, MAIN_ACTIONS[0].action)}
                className="text-xs px-3 py-1 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/40 rounded-lg transition"
              >
                이어서 쓰기
              </button>
              <button
                onClick={onNextChapter}
                className="flex items-center gap-1 text-xs px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
              >
                다음 챕터로 <ChevronRight size={12} />
              </button>
            </div>
          </div>
        )}

        {/* Action buttons row */}
        <div className="flex items-center gap-2 mb-3">
          {MAIN_ACTIONS.map((act) => (
            <button
              key={act.id}
              onClick={() => runAction(act.message, act.action)}
              disabled={isStreaming}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isStreaming && lastAction?.action === act.action ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <span>{act.emoji}</span>
              )}
              {act.label}
            </button>
          ))}

          {/* More dropdown */}
          <div className="relative" ref={moreRef}>
            <button
              onClick={() => setShowMore(!showMore)}
              disabled={isStreaming}
              className="flex items-center gap-1 px-3 py-2 text-sm text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 transition disabled:opacity-40"
            >
              <ChevronUp size={14} className={`transition ${showMore ? 'rotate-180' : ''}`} />
              더
            </button>

            {showMore && (
              <div className="absolute bottom-full left-0 mb-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg py-1 w-40 z-10">
                {MORE_ACTIONS.map((act) => (
                  <button
                    key={act.id}
                    onClick={() => runAction(act.message)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition text-left"
                  >
                    <span>{act.emoji}</span>
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1" />

          {/* Creativity picker */}
          <div className="relative" ref={creativityRef}>
            <button
              onClick={() => setShowCreativity(!showCreativity)}
              className={`flex items-center gap-1.5 px-2.5 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition ${creativityInfo.color}`}
              title="AI 창의성 수준"
            >
              <Sparkles size={12} />
              <span className="font-medium">{creativityInfo.label}</span>
            </button>

            {showCreativity && (
              <div className="absolute bottom-full right-0 mb-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg p-3 w-48 z-10">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium">AI 창의성</p>
                <div className="flex flex-col gap-1">
                  {[1, 2, 3, 4, 5].map((level) => {
                    const info = CREATIVITY_LABELS[level];
                    return (
                      <button
                        key={level}
                        onClick={() => { setAiCreativity(level); setShowCreativity(false); }}
                        className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-sm transition ${
                          aiCreativity === level
                            ? 'bg-gray-100 dark:bg-gray-800 font-semibold'
                            : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        <span className={info.color}>{info.label}</span>
                        <span className="text-xs text-gray-400">{info.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                goalReached ? 'bg-green-500' : progress > 75 ? 'bg-accent-500' : 'bg-accent-400'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0 tabular-nums">
            {progress}% ({charCount.toLocaleString()}자 / {charGoal.toLocaleString()}자)
          </span>
        </div>
      </div>
    </div>
  );
});

export default EasyModeFloatingBar;
