'use client';

import { useRef, useState } from 'react';
import { BookOpen, Sparkles, RefreshCw, ChevronDown, User, Zap, RotateCcw } from 'lucide-react';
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

export default function StoryProgressionPanel({ projectId, chapterId }: StoryProgressionPanelProps) {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [isLoadingDigests, setIsLoadingDigests] = useState(false);
  const [isGeneratingDigest, setIsGeneratingDigest] = useState(false);
  const [arcText, setArcText] = useState('');
  const [isGeneratingArc, setIsGeneratingArc] = useState(false);
  const [arcFocus, setArcFocus] = useState<'both' | 'characters' | 'plot'>('both');
  const [expandedDigests, setExpandedDigests] = useState<string[]>([]);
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
      {/* 챕터 다이제스트 섹션 */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">챕터 다이제스트</h4>
          <button
            onClick={loadProgression}
            disabled={isLoadingDigests}
            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
            title="새로고침"
          >
            <RefreshCw size={13} className={isLoadingDigests ? 'animate-spin' : ''} />
          </button>
        </div>

        <button
          onClick={generateDigest}
          disabled={isGeneratingDigest || !chapterId}
          className="w-full mb-3 flex items-center justify-center gap-2 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-sm rounded-lg transition font-medium"
        >
          {isGeneratingDigest ? <RotateCcw size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {isGeneratingDigest ? '생성 중...' : '현재 챕터 다이제스트 생성'}
        </button>

        {digests.length === 0 ? (
          <p className="text-xs text-center text-gray-400 dark:text-gray-500 py-4">
            다이제스트 없음 — 각 챕터 작성 후 위 버튼을 눌러 생성하세요
          </p>
        ) : (
          <div className="space-y-2">
            {digests.map((d) => (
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
                    {/* 요약 */}
                    <p className="text-gray-700 dark:text-gray-300 leading-relaxed">{d.summary}</p>

                    {/* 플롯 이벤트 */}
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

                    {/* 캐릭터 변화 */}
                    {d.characters?.length > 0 && (
                      <div>
                        <p className="font-semibold text-blue-500 dark:text-blue-400 flex items-center gap-1 mb-1">
                          <User size={11} /> 캐릭터
                        </p>
                        <div className="space-y-1.5 ml-1">
                          {d.characters.map((c, i) => (
                            <div key={i} className="space-y-0.5">
                              <span className="font-medium text-gray-800 dark:text-gray-200">{c.name}</span>
                              <span className="text-gray-400 dark:text-gray-500"> · {c.emotion}</span>
                              <p className="text-gray-600 dark:text-gray-400">{c.actions}</p>
                              {c.development && (
                                <p className="text-indigo-600 dark:text-indigo-400 italic">▸ {c.development}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 전환점 */}
                    {d.turning_point && (
                      <p className="text-amber-600 dark:text-amber-400 font-medium">⚡ {d.turning_point}</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 아크 요약 섹션 */}
      <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
        <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">전체 아크 요약</h4>

        {/* Focus 선택 */}
        <div className="flex gap-1 mb-2">
          {([['both', '통합'], ['characters', '캐릭터'], ['plot', '플롯']] as const).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setArcFocus(val)}
              className={`flex-1 text-xs py-1 rounded border transition ${
                arcFocus === val
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-indigo-400'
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
          <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 max-h-64 overflow-y-auto">
            {isGeneratingArc && !arcText && (
              <p className="text-xs text-indigo-400 animate-pulse">분석 중...</p>
            )}
            <pre className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed font-sans">{arcText}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
