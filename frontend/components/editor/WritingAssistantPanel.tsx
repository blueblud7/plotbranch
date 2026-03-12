'use client';

import { useState, useEffect } from 'react';
import { Loader2, RotateCcw, PlusCircle, ChevronRight } from 'lucide-react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// ─── Quick actions ───────────────────────────────────────────────────────────

const QUICK_ACTIONS = [
  {
    id: 'continue', emoji: '▶', label: '이어쓰기',
    message: '현재 내용에 이어서 자연스럽게 다음 내용을 써줘. 기존 문체와 분위기를 유지해.',
    action: 'continue',
    color: 'bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-300',
  },
  {
    id: 'dialogue', emoji: '💬', label: '대화 장면',
    message: '현재 상황에서 자연스러운 캐릭터 대화 장면을 추가해줘.',
    action: 'dialogue',
    color: 'bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/40 text-green-700 dark:text-green-300',
  },
  {
    id: 'scene_desc', emoji: '🌿', label: '배경 묘사',
    message: '현재 장면의 배경, 공간, 분위기를 감각적으로 묘사해줘.',
    action: 'scene_description',
    color: 'bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'tension', emoji: '⚡', label: '갈등 고조',
    message: '현재 장면의 긴장감과 갈등을 고조시키는 내용을 이어써줘. 캐릭터의 충돌이나 위기감을 높여줘.',
    action: 'tension',
    color: 'bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  },
  {
    id: 'transition', emoji: '🔄', label: '장면 전환',
    message: '현재 장면을 마무리하고 다음 장면으로 자연스럽게 전환하는 내용을 써줘.',
    action: 'transition',
    color: 'bg-purple-50 dark:bg-purple-900/20 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300',
  },
  {
    id: 'inner', emoji: '💭', label: '내면 독백',
    message: '주인공의 내면 심리와 감정, 생각을 깊이 있게 묘사해줘.',
    action: 'inner_monologue',
    color: 'bg-pink-50 dark:bg-pink-900/20 hover:bg-pink-100 dark:hover:bg-pink-900/40 text-pink-700 dark:text-pink-300',
  },
];

const MOODS = ['긴장', '감동', '액션', '일상', '갈등', '로맨스', '미스터리', '반전'];

// ─── Streaming helper ────────────────────────────────────────────────────────

async function streamContent(
  {
    projectId, chapterId, chapterContent, message, action, length,
  }: {
    projectId: string;
    chapterId?: string;
    chapterContent?: string;
    message: string;
    action?: string;
    length?: string;
  },
  onChunk: (text: string) => void,
): Promise<string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') || '' : '';
  const res = await fetch(`${API_BASE_URL}/api/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      project_id: projectId,
      chapter_id: chapterId,
      chapter_content: chapterContent || '',
      message,
      action,
      length,
    }),
  });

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
        if (payload === '[DONE]') continue;
        try {
          const p = JSON.parse(payload);
          if (p.text) { accumulated += p.text; onChunk(accumulated); }
        } catch {}
      }
    }
  }
  return accumulated;
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface WritingAssistantPanelProps {
  projectId: string;
  chapterId?: string;
  chapterContent?: string;
  onInsert: (text: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function WritingAssistantPanel({
  projectId, chapterId, chapterContent, onInsert,
}: WritingAssistantPanelProps) {
  const [subTab, setSubTab] = useState<'quick' | 'scene'>('quick');
  const [preview, setPreview] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [lastAction, setLastAction] = useState<typeof QUICK_ACTIONS[0] | null>(null);
  const [continueLength, setContinueLength] = useState<'short' | 'medium' | 'long'>('medium');

  // Scene builder state
  const [sceneSummary, setSceneSummary] = useState('');
  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [scenePov, setScenePov] = useState('');

  // Reset preview when switching tabs
  useEffect(() => { setPreview(''); setLastAction(null); }, [subTab]);

  // ── Quick action ──────────────────────────────────────────────────────────
  const runQuickAction = async (act: typeof QUICK_ACTIONS[0]) => {
    if (isStreaming) return;
    setLastAction(act);
    setPreview('');
    setIsStreaming(true);
    try {
      await streamContent(
        {
          projectId, chapterId, chapterContent, message: act.message, action: act.action,
          length: act.id === 'continue' ? continueLength : undefined,
        },
        (text) => setPreview(text),
      );
    } catch {
      setPreview('생성 중 오류가 발생했습니다.');
    } finally {
      setIsStreaming(false);
    }
  };

  const handleRegenerate = () => {
    if (lastAction) runQuickAction(lastAction);
  };

  // ── Scene builder ─────────────────────────────────────────────────────────
  const runSceneBuilder = async () => {
    if (!sceneSummary.trim() || isStreaming) return;
    setPreview('');
    setIsStreaming(true);

    const moodLine = selectedMoods.length ? `분위기: ${selectedMoods.join(', ')}` : '';
    const povLine = scenePov.trim() ? `주요 등장인물/시점: ${scenePov}` : '';
    const message = `다음 씬을 작성해줘.

씬 내용: ${sceneSummary}
${moodLine}
${povLine}

현재까지의 이야기 흐름을 유지하면서, 위 내용을 바탕으로 생동감 있는 씬을 써줘. 대화, 행동, 묘사를 적절히 섞어서 작성해.`;

    try {
      await streamContent(
        { projectId, chapterId, chapterContent, message },
        (text) => setPreview(text),
      );
    } catch {
      setPreview('생성 중 오류가 발생했습니다.');
    } finally {
      setIsStreaming(false);
    }
  };

  const subTabClass = (t: string) =>
    `flex-1 py-1.5 text-xs font-medium rounded-lg transition ${
      subTab === t
        ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
    }`;

  const moodChipClass = (m: string) =>
    `text-xs px-2.5 py-1 rounded-full border cursor-pointer transition select-none ${
      selectedMoods.includes(m)
        ? 'bg-indigo-600 border-indigo-600 text-white'
        : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-indigo-400'
    }`;

  return (
    <div className="flex flex-col h-full">
      {/* Sub-tab selector */}
      <div className="p-2 bg-gray-100 dark:bg-gray-800 m-3 rounded-xl flex">
        <button onClick={() => setSubTab('quick')} className={subTabClass('quick')}>
          ⚡ 빠른 쓰기
        </button>
        <button onClick={() => setSubTab('scene')} className={subTabClass('scene')}>
          🎬 씬 빌더
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">

        {/* ── Quick Write ── */}
        {subTab === 'quick' && (
          <>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              버튼 하나로 다음 내용을 생성하고 챕터에 삽입합니다.
            </p>

            {/* 이어쓰기 + 분량 선택 */}
            <div className="rounded-xl border border-blue-200 dark:border-blue-800 overflow-hidden">
              <button
                onClick={() => runQuickAction(QUICK_ACTIONS[0])}
                disabled={isStreaming}
                className={`w-full flex items-center gap-2 px-3 py-2.5 text-left transition disabled:opacity-40 disabled:cursor-not-allowed ${QUICK_ACTIONS[0].color}`}
              >
                <span className="text-base leading-none">{QUICK_ACTIONS[0].emoji}</span>
                <span className="text-xs font-semibold">{QUICK_ACTIONS[0].label}</span>
              </button>
              <div className="flex items-center gap-1.5 px-2 py-1.5 bg-white dark:bg-gray-900 border-t border-blue-100 dark:border-blue-900">
                <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0">분량</span>
                {(['short', 'medium', 'long'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setContinueLength(l)}
                    className={`flex-1 py-0.5 text-xs rounded border transition ${
                      continueLength === l
                        ? 'bg-blue-600 border-blue-600 text-white font-semibold'
                        : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-blue-400'
                    }`}
                  >
                    {l === 'short' ? '짧게' : l === 'medium' ? '보통' : '길게'}
                  </button>
                ))}
              </div>
            </div>

            {/* Action grid (나머지 액션) */}
            <div className="grid grid-cols-2 gap-2">
              {QUICK_ACTIONS.slice(1).map((act) => (
                <button
                  key={act.id}
                  onClick={() => runQuickAction(act)}
                  disabled={isStreaming}
                  className={`flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-xl text-left transition border border-transparent disabled:opacity-40 disabled:cursor-not-allowed ${act.color}`}
                >
                  <span className="text-base leading-none">{act.emoji}</span>
                  <span className="text-xs font-semibold mt-1">{act.label}</span>
                </button>
              ))}
            </div>

            {/* Streaming indicator */}
            {isStreaming && !preview && (
              <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 py-2">
                <Loader2 size={12} className="animate-spin" />
                AI가 작성 중입니다...
              </div>
            )}

            {/* Preview */}
            {preview && (
              <div className="space-y-2">
                <div className="relative">
                  <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 flex items-center gap-1">
                    {isStreaming && <Loader2 size={10} className="animate-spin" />}
                    미리보기
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
                    {preview}
                    {isStreaming && <span className="inline-block w-1.5 h-4 bg-blue-500 ml-0.5 animate-pulse rounded-sm" />}
                  </div>
                </div>

                {!isStreaming && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => onInsert(preview)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition"
                    >
                      <PlusCircle size={13} />
                      챕터에 삽입
                    </button>
                    <button
                      onClick={handleRegenerate}
                      className="px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
                      title="재생성"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ── Scene Builder ── */}
        {subTab === 'scene' && (
          <>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              씬의 내용을 간단히 설명하면 AI가 완성된 씬을 작성합니다.
            </p>

            {/* Summary */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5 block">
                씬 내용 <span className="text-red-400">*</span>
              </label>
              <textarea
                value={sceneSummary}
                onChange={(e) => setSceneSummary(e.target.value)}
                placeholder="예: 주인공이 적의 저택에 잠입하다 경비와 마주친다."
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
              />
            </div>

            {/* Mood chips */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5 block">
                분위기 <span className="text-gray-400 font-normal">(복수 선택)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MOODS.map((m) => (
                  <span
                    key={m}
                    onClick={() =>
                      setSelectedMoods((prev) =>
                        prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                      )
                    }
                    className={moodChipClass(m)}
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* POV / characters */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5 block">
                주요 등장인물 <span className="text-gray-400 font-normal">(선택)</span>
              </label>
              <input
                value={scenePov}
                onChange={(e) => setScenePov(e.target.value)}
                placeholder="예: 주인공 이재환, 적 캐릭터 레이븐"
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
              />
            </div>

            {/* Generate button */}
            <button
              onClick={runSceneBuilder}
              disabled={!sceneSummary.trim() || isStreaming}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition"
            >
              {isStreaming
                ? <><Loader2 size={14} className="animate-spin" /> 씬 작성 중...</>
                : <>AI로 씬 생성 <ChevronRight size={14} /></>}
            </button>

            {/* Preview */}
            {preview && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 flex items-center gap-1">
                  {isStreaming && <Loader2 size={10} className="animate-spin" />}
                  생성된 씬
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto">
                  {preview}
                  {isStreaming && <span className="inline-block w-1.5 h-4 bg-indigo-500 ml-0.5 animate-pulse rounded-sm" />}
                </div>

                {!isStreaming && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => onInsert(preview)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition"
                    >
                      <PlusCircle size={13} />
                      챕터에 추가
                    </button>
                    <button
                      onClick={runSceneBuilder}
                      className="px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
                      title="재생성"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
