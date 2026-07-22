'use client';

import { useRef, useState } from 'react';
import { BookOpen, Sparkles, RefreshCw, ChevronDown, User, Zap, RotateCcw, GitCommitHorizontal, List } from 'lucide-react';
import { progressionApi } from '@/lib/api-client';
import { toast } from 'sonner';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

interface CharacterEntry {
  name: string;
  actions: string;
  emotion: string;
  development?: string | null;
}

interface Digest {
  chapter_id: string;
  chapter_title: string;
  order_index: number;
  summary: string;
  characters: CharacterEntry[];
  plot_events: string[];
  turning_point?: string | null;
}

interface StoryProgressionPanelProps {
  projectId: string;
  chapterId?: string;
}

// ── Emotion → color mapping ──────────────────────────────────────────────────
function emotionColor(emotion: string): string {
  const e = emotion.toLowerCase();
  if (/행복|기쁨|즐거|설렘|희망|만족|신남|활기/.test(e))
    return 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800';
  if (/슬픔|비통|절망|괴로|눈물|상실|우울/.test(e))
    return 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800';
  if (/분노|화남|격분|적대|증오|짜증/.test(e))
    return 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800';
  if (/두려|불안|긴장|공포|초조|걱정/.test(e))
    return 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800';
  if (/결의|의지|다짐|각오|용기|굳건/.test(e))
    return 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
  if (/놀람|충격|당혹|혼란|의아/.test(e))
    return 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800';
  return 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700';
}

// ── Character Timeline View ───────────────────────────────────────────────────
function CharacterTimeline({ digests }: { digests: Digest[] }) {
  const [selectedChar, setSelectedChar] = useState<string | null>(null);

  if (digests.length === 0) {
    return (
      <p className="text-xs text-center text-gray-400 dark:text-gray-500 py-8">
        다이제스트가 없습니다. 먼저 챕터 다이제스트를 생성하세요.
      </p>
    );
  }

  // Collect all unique character names (preserving first-seen order)
  const allChars = Array.from(
    new Set(digests.flatMap((d) => d.characters.map((c) => c.name)))
  );

  const chars = selectedChar ? [selectedChar] : allChars;
  const sorted = [...digests].sort((a, b) => a.order_index - b.order_index);

  return (
    <div>
      {/* Character filter pills */}
      <div className="flex flex-wrap gap-1 mb-3">
        <button
          onClick={() => setSelectedChar(null)}
          className={`text-[11px] px-2 py-0.5 rounded-full border transition ${
            !selectedChar
              ? 'bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900 border-gray-800 dark:border-gray-200'
              : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-gray-500'
          }`}
        >
          전체
        </button>
        {allChars.map((name) => (
          <button
            key={name}
            onClick={() => setSelectedChar(selectedChar === name ? null : name)}
            className={`text-[11px] px-2 py-0.5 rounded-full border transition ${
              selectedChar === name
                ? 'bg-violet-600 text-white border-violet-600'
                : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-violet-400'
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {/* Timeline table – horizontally scrollable */}
      <div className="overflow-x-auto -mx-4 px-4">
        <table className="border-collapse" style={{ minWidth: sorted.length * 112 }}>
          {/* Chapter headers */}
          <thead>
            <tr>
              <th className="text-left pr-3 pb-2 w-16 shrink-0">
                <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">캐릭터</span>
              </th>
              {sorted.map((d) => (
                <th
                  key={d.chapter_id}
                  className="text-center pb-2 px-1"
                  style={{ width: 104 }}
                >
                  <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300 truncate max-w-[96px]">
                    {d.chapter_title}
                  </div>
                  {d.turning_point && (
                    <div className="w-2 h-2 rounded-full bg-amber-400 mx-auto mt-0.5" title={d.turning_point} />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chars.map((charName) => (
              <tr key={charName}>
                {/* Character name */}
                <td className="pr-3 py-1 align-top">
                  <div className="flex items-center gap-1">
                    <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center text-white text-[9px] font-bold shrink-0">
                      {charName[0]}
                    </div>
                    <span className="text-[11px] font-medium text-gray-700 dark:text-gray-200 whitespace-nowrap">
                      {charName}
                    </span>
                  </div>
                </td>

                {/* Cells per chapter */}
                {sorted.map((d) => {
                  const entry = d.characters.find((c) => c.name === charName);
                  return (
                    <td key={d.chapter_id} className="px-1 py-1 align-top" style={{ width: 104 }}>
                      {entry ? (
                        <div
                          className={`rounded-lg border p-1.5 text-[10px] leading-tight ${emotionColor(entry.emotion)} ${
                            entry.development ? 'ring-1 ring-violet-400 dark:ring-violet-500' : ''
                          }`}
                        >
                          <p className="font-semibold mb-0.5 truncate" title={entry.emotion}>
                            {entry.emotion}
                          </p>
                          <p className="text-[10px] opacity-80 line-clamp-2" title={entry.actions}>
                            {entry.actions}
                          </p>
                          {entry.development && (
                            <p className="mt-1 text-violet-700 dark:text-violet-300 font-medium text-[9px] line-clamp-1" title={entry.development}>
                              ▸ {entry.development}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-gray-200 dark:border-gray-700 h-8 flex items-center justify-center">
                          <span className="text-[10px] text-gray-300 dark:text-gray-600">—</span>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-2">
        {[
          { label: '긍정', color: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300' },
          { label: '슬픔', color: 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300' },
          { label: '분노', color: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300' },
          { label: '불안', color: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300' },
          { label: '결의', color: 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300' },
        ].map((l) => (
          <span key={l.label} className={`text-[10px] px-1.5 py-0.5 rounded ${l.color}`}>
            {l.label}
          </span>
        ))}
        <span className="text-[10px] text-gray-400 dark:text-gray-500 ml-1">
          ◇ 테두리 = 성장/변화
        </span>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
type ViewMode = 'digest' | 'timeline' | 'arc';

export default function StoryProgressionPanel({ projectId, chapterId }: StoryProgressionPanelProps) {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [isLoadingDigests, setIsLoadingDigests] = useState(false);
  const [isGeneratingDigest, setIsGeneratingDigest] = useState(false);
  const [arcText, setArcText] = useState('');
  const [isGeneratingArc, setIsGeneratingArc] = useState(false);
  const [arcFocus, setArcFocus] = useState<'both' | 'characters' | 'plot'>('both');
  const [expandedDigests, setExpandedDigests] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('digest');
  const abortRef = useRef<AbortController | null>(null);

  const loadProgression = async () => {
    setIsLoadingDigests(true);
    try {
      const res = await progressionApi.getProgression(projectId);
      setDigests(res.data.digests || []);
    } catch {
      toast.error('진행 데이터를 불러올 수 없습니다');
    } finally {
      setIsLoadingDigests(false);
    }
  };

  const generateDigest = async () => {
    if (!chapterId) {
      toast.error('먼저 챕터를 선택하세요');
      return;
    }
    setIsGeneratingDigest(true);
    try {
      await progressionApi.generateDigest(projectId, chapterId);
      toast.success('챕터 다이제스트가 생성되었습니다');
      await loadProgression();
    } catch {
      toast.error('다이제스트 생성 실패');
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  const generateArcSummary = async () => {
    if (digests.length === 0) {
      toast.error('먼저 챕터 다이제스트를 생성하세요');
      return;
    }
    setIsGeneratingArc(true);
    setArcText('');
    abortRef.current = new AbortController();
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : '';

    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/arc-summary`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ project_id: projectId, focus: arcFocus }),
        signal: abortRef.current.signal,
      });
      if (!res.ok) throw new Error('arc summary failed');

      const reader = res.body?.getReader();
      if (!reader) throw new Error('no stream');
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const payload = line.slice(6).trim();
            if (payload === '[DONE]') break;
            try {
              const parsed = JSON.parse(payload);
              if (parsed.text) {
                accumulated += parsed.text;
                setArcText(accumulated);
              }
            } catch {}
          }
        }
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') toast.error('아크 요약 생성 실패');
    } finally {
      setIsGeneratingArc(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsGeneratingArc(false);
  };

  const toggleDigest = (id: string) =>
    setExpandedDigests((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  return (
    <div className="space-y-4">
      {/* View mode tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl">
        {([
          ['digest', <List size={12} />, '다이제스트'] as const,
          ['timeline', <GitCommitHorizontal size={12} />, '타임라인'] as const,
          ['arc', <BookOpen size={12} />, '아크 요약'] as const,
        ] as [ViewMode, React.ReactNode, string][]).map(([mode, icon, label]) => (
          <button
            key={mode}
            onClick={() => {
              setViewMode(mode);
              if (digests.length === 0) loadProgression();
            }}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-lg transition ${
              viewMode === mode
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {/* Digest controls (always visible for generation) */}
      <div className="flex items-center gap-2">
        <button
          onClick={generateDigest}
          disabled={isGeneratingDigest || !chapterId}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-xs rounded-lg transition font-medium"
        >
          {isGeneratingDigest ? <RotateCcw size={12} className="animate-spin" /> : <Sparkles size={12} />}
          {isGeneratingDigest ? '생성 중...' : '현재 챕터 다이제스트'}
        </button>
        <button
          onClick={loadProgression}
          disabled={isLoadingDigests}
          className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition border border-gray-200 dark:border-gray-700 rounded-lg"
          title="새로고침"
        >
          <RefreshCw size={13} className={isLoadingDigests ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* ── Digest View ── */}
      {viewMode === 'digest' && (
        digests.length === 0 ? (
          <p className="text-xs text-center text-gray-400 dark:text-gray-500 py-4">
            다이제스트 없음 — 각 챕터 작성 후 위 버튼을 눌러 생성하세요
          </p>
        ) : (
          <div className="space-y-2">
            {[...digests].sort((a, b) => a.order_index - b.order_index).map((d) => (
              <div key={d.chapter_id} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                <button
                  onClick={() => toggleDigest(d.chapter_id)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-750 transition text-left"
                >
                  <span className="text-xs font-medium text-gray-800 dark:text-gray-200 truncate">{d.chapter_title}</span>
                  <ChevronDown
                    size={12}
                    className={`shrink-0 ml-2 text-gray-400 transition-transform ${expandedDigests.includes(d.chapter_id) ? 'rotate-0' : '-rotate-90'}`}
                  />
                </button>
                {expandedDigests.includes(d.chapter_id) && (
                  <div className="px-3 py-2 space-y-2 text-xs">
                    <p className="text-gray-700 dark:text-gray-300 leading-relaxed">{d.summary}</p>

                    {d.plot_events?.length > 0 && (
                      <div>
                        <p className="font-semibold text-orange-500 dark:text-orange-400 flex items-center gap-1 mb-1">
                          <Zap size={11} /> 핵심 사건
                        </p>
                        <ul className="space-y-0.5 ml-3">
                          {d.plot_events.map((ev, i) => (
                            <li key={i} className="text-gray-600 dark:text-gray-400 list-disc list-inside">{ev}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {d.characters?.length > 0 && (
                      <div>
                        <p className="font-semibold text-violet-500 dark:text-violet-400 flex items-center gap-1 mb-1">
                          <User size={11} /> 캐릭터
                        </p>
                        <div className="space-y-1.5 ml-1">
                          {d.characters.map((c, i) => (
                            <div key={i} className="space-y-0.5">
                              <span className="font-medium text-gray-800 dark:text-gray-200">{c.name}</span>
                              <span className="text-gray-400 dark:text-gray-500"> · {c.emotion}</span>
                              <p className="text-gray-600 dark:text-gray-400">{c.actions}</p>
                              {c.development && (
                                <p className="text-violet-600 dark:text-violet-400 italic">▸ {c.development}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {d.turning_point && (
                      <p className="text-amber-600 dark:text-amber-400 font-medium">⚡ {d.turning_point}</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* ── Timeline View ── */}
      {viewMode === 'timeline' && <CharacterTimeline digests={digests} />}

      {/* ── Arc Summary View ── */}
      {viewMode === 'arc' && (
        <div className="space-y-3">
          <div className="flex gap-1">
            {([['both', '통합'], ['characters', '캐릭터'], ['plot', '플롯']] as const).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setArcFocus(val)}
                className={`flex-1 text-xs py-1 rounded border transition ${
                  arcFocus === val
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-violet-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {isGeneratingArc ? (
            <button
              onClick={handleStop}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg transition font-medium"
            >
              <RotateCcw size={14} className="animate-spin" /> 중지
            </button>
          ) : (
            <button
              onClick={generateArcSummary}
              disabled={digests.length === 0}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white text-sm rounded-lg transition font-medium"
            >
              <BookOpen size={14} /> 아크 요약 생성
            </button>
          )}

          {(isGeneratingArc || arcText) && (
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 max-h-64 overflow-y-auto">
              {isGeneratingArc && !arcText && (
                <p className="text-xs text-violet-400 animate-pulse">분석 중...</p>
              )}
              <pre className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed font-sans">{arcText}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
