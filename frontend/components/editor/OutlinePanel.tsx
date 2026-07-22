'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Plus, Trash2, ChevronUp, ChevronDown, Sparkles, Loader2 } from 'lucide-react';
import { aiApi, chaptersApi, type OutlineBeat } from '@/lib/api-client';
import { toast } from 'sonner';

interface OutlinePanelProps {
  chapterId?: string;
  /** Word count of the current chapter — used for "현재 분량" comparison vs. target */
  chapterWordCount?: number;
}

const STATUS_OPTIONS: { value: OutlineBeat['status']; label: string; cls: string }[] = [
  { value: 'draft',   label: '초안',   cls: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400' },
  { value: 'written', label: '작성됨', cls: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300' },
  { value: 'done',    label: '완료',   cls: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300' },
];

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
  ? crypto.randomUUID()
  : Math.random().toString(36).slice(2) + Date.now().toString(36);

export default function OutlinePanel({ chapterId, chapterWordCount = 0 }: OutlinePanelProps) {
  const [beats, setBeats] = useState<OutlineBeat[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genCount, setGenCount] = useState(5);
  const [genInstruction, setGenInstruction] = useState('');
  const [showGenForm, setShowGenForm] = useState(false);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);
  const skipPersistRef = useRef(false);

  // Load beats when chapter changes
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!chapterId) {
        setBeats([]);
        setLoaded(false);
        return;
      }
      setLoaded(false);
      try {
        const res = await chaptersApi.getChapter(chapterId);
        if (cancelled) return;
        const raw = res.data.outline_beats as OutlineBeat[] | null | undefined;
        skipPersistRef.current = true; // prevent the load from triggering a save
        const sorted = (raw || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setBeats(sorted);
      } catch {
        if (!cancelled) setBeats([]);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [chapterId]);

  // Debounced auto-save
  useEffect(() => {
    if (!loaded || !chapterId) return;
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await chaptersApi.updateChapter(chapterId, {
          outline_beats: beats.map((b, i) => ({ ...b, order: i })),
        });
      } catch {
        toast.error('비트 저장 실패');
      }
    }, 600);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [beats, loaded, chapterId]);

  const updateBeat = (id: string, patch: Partial<OutlineBeat>) => {
    setBeats((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const addBeat = () => {
    setBeats((prev) => [
      ...prev,
      { id: newId(), title: '새 비트', summary: '', status: 'draft', order: prev.length, target_words: null },
    ]);
  };

  const deleteBeat = (id: string) => {
    setBeats((prev) => prev.filter((b) => b.id !== id));
  };

  const moveBeat = (id: string, dir: -1 | 1) => {
    setBeats((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx < 0) return prev;
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const arr = prev.slice();
      const [item] = arr.splice(idx, 1);
      arr.splice(next, 0, item);
      return arr;
    });
  };

  const handleGenerate = useCallback(async () => {
    if (!chapterId) return;
    setIsGenerating(true);
    try {
      const res = await aiApi.generateBeats({
        chapter_id: chapterId,
        count: genCount,
        instruction: genInstruction || undefined,
      });
      const generated = res.data.beats || [];
      // Append (don't overwrite) so manual work isn't lost
      setBeats((prev) => [
        ...prev,
        ...generated.map((b, i) => ({ ...b, order: prev.length + i })),
      ]);
      toast.success(`비트 ${generated.length}개 생성됨`);
      setShowGenForm(false);
      setGenInstruction('');
    } catch (e: any) {
      const detail = e?.response?.data?.detail || e?.message || '비트 생성 실패';
      toast.error(detail);
    } finally {
      setIsGenerating(false);
    }
  }, [chapterId, genCount, genInstruction]);

  const totalTarget = beats.reduce((sum, b) => sum + (b.target_words || 0), 0);
  const completedCount = beats.filter((b) => b.status === 'done').length;

  if (!chapterId) {
    return (
      <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
        챕터를 선택해주세요
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      {/* Header / summary */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-gray-500 dark:text-gray-400">
          {beats.length}개 비트 · 완료 {completedCount}/{beats.length}
          {totalTarget > 0 && (
            <> · 목표 {totalTarget.toLocaleString()}자{chapterWordCount > 0 && ` / 현재 ${chapterWordCount.toLocaleString()}`}</>
          )}
        </div>
      </div>

      {/* AI generate */}
      {!showGenForm ? (
        <button
          onClick={() => setShowGenForm(true)}
          disabled={isGenerating}
          className="w-full px-3 py-2 text-sm bg-violet-100 dark:bg-violet-900/30 hover:bg-violet-200 dark:hover:bg-violet-900/50 text-violet-700 dark:text-violet-300 rounded-lg transition font-medium flex items-center justify-center gap-2"
        >
          <Sparkles size={15} />
          AI로 비트 생성
        </button>
      ) : (
        <div className="border border-violet-200 dark:border-violet-800 rounded-lg p-3 space-y-2 bg-violet-50/50 dark:bg-violet-900/10">
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 dark:text-gray-400">개수</label>
            <input
              type="number"
              min={2}
              max={12}
              value={genCount}
              onChange={(e) => setGenCount(Math.max(2, Math.min(12, parseInt(e.target.value) || 5)))}
              className="w-16 text-xs px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            />
          </div>
          <textarea
            value={genInstruction}
            onChange={(e) => setGenInstruction(e.target.value)}
            placeholder="추가 지시 (예: 갈등을 단계적으로 고조시키도록)"
            rows={2}
            className="w-full text-xs px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 resize-none focus:outline-none focus:ring-1 focus:ring-violet-400"
          />
          <div className="flex gap-1.5">
            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="flex-1 px-3 py-1.5 text-xs bg-violet-600 hover:bg-violet-700 disabled:bg-gray-400 text-white rounded transition flex items-center justify-center gap-1.5 font-medium"
            >
              {isGenerating ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {isGenerating ? '생성 중...' : '생성 (기존 비트에 추가)'}
            </button>
            <button
              onClick={() => { setShowGenForm(false); setGenInstruction(''); }}
              disabled={isGenerating}
              className="px-3 py-1.5 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded transition"
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* Beat list */}
      {!loaded ? (
        <p className="text-xs text-gray-500 dark:text-gray-400">로딩 중...</p>
      ) : beats.length === 0 ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 py-4 text-center">
          아직 비트가 없습니다. 직접 추가하거나 AI로 생성하세요.
        </p>
      ) : (
        <div className="space-y-2">
          {beats.map((b, i) => (
            <BeatCard
              key={b.id}
              beat={b}
              isFirst={i === 0}
              isLast={i === beats.length - 1}
              index={i}
              onChange={(patch) => updateBeat(b.id, patch)}
              onDelete={() => deleteBeat(b.id)}
              onMoveUp={() => moveBeat(b.id, -1)}
              onMoveDown={() => moveBeat(b.id, 1)}
            />
          ))}
        </div>
      )}

      {/* Add beat */}
      <button
        onClick={addBeat}
        className="w-full px-3 py-2 text-sm bg-violet-100 dark:bg-violet-900/30 hover:bg-violet-200 dark:hover:bg-violet-900/50 text-violet-600 dark:text-violet-400 rounded-lg transition font-medium flex items-center justify-center gap-2"
      >
        <Plus size={16} />
        비트 추가
      </button>
    </div>
  );
}

function BeatCard({
  beat,
  index,
  isFirst,
  isLast,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  beat: OutlineBeat;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onChange: (patch: Partial<OutlineBeat>) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const status = beat.status || 'draft';

  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-2 bg-white dark:bg-gray-800/50">
      <div className="flex items-start gap-1.5">
        <span className="text-xs text-gray-400 dark:text-gray-500 mt-1.5 w-5 text-center font-mono shrink-0">
          {index + 1}
        </span>

        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={beat.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="비트 제목"
            className="w-full text-sm font-medium px-1.5 py-0.5 border-0 bg-transparent text-gray-900 dark:text-gray-100 focus:outline-none focus:bg-gray-50 dark:focus:bg-gray-700 rounded"
          />

          <div className="flex items-center gap-1.5 mt-1 px-1.5 flex-wrap">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s.value}
                onClick={() => onChange({ status: s.value })}
                className={`text-xs px-1.5 py-0.5 rounded transition ${
                  status === s.value ? s.cls + ' font-medium' : 'text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                {s.label}
              </button>
            ))}
            <button
              onClick={() => setExpanded((v) => !v)}
              className="ml-auto text-xs text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            >
              {expanded ? '접기' : '자세히'}
            </button>
          </div>

          {expanded && (
            <div className="mt-2 space-y-1.5 px-1.5 pb-1">
              <textarea
                value={beat.summary || ''}
                onChange={(e) => onChange({ summary: e.target.value })}
                placeholder="이 비트에서 일어나는 일"
                rows={2}
                className="w-full text-xs px-2 py-1 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 placeholder-gray-400 resize-none focus:outline-none focus:ring-1 focus:ring-violet-400"
              />
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-gray-500 dark:text-gray-400">목표 분량</label>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={beat.target_words || ''}
                  onChange={(e) => {
                    const v = parseInt(e.target.value);
                    onChange({ target_words: isNaN(v) ? null : v });
                  }}
                  placeholder="500"
                  className="w-20 text-xs px-2 py-0.5 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                />
                <span className="text-xs text-gray-400">자</span>
              </div>
            </div>
          )}

          {!expanded && beat.summary && (
            <p className="text-xs text-gray-500 dark:text-gray-400 px-1.5 mt-0.5 line-clamp-2">
              {beat.summary}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-0.5 shrink-0">
          <button
            onClick={onMoveUp}
            disabled={isFirst}
            className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-20 disabled:cursor-not-allowed"
          >
            <ChevronUp size={14} />
          </button>
          <button
            onClick={onMoveDown}
            disabled={isLast}
            className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-20 disabled:cursor-not-allowed"
          >
            <ChevronDown size={14} />
          </button>
          <button
            onClick={onDelete}
            className="p-0.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
