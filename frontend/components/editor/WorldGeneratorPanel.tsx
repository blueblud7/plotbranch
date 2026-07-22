'use client';

import { useRef, useState } from 'react';
import { Globe, Sparkles, Save, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const GENRES = ['판타지', '현대 판타지', '무협', 'SF', '로맨스 판타지', '현대물', '역사물', '공포/스릴러', '이세계', '아포칼립스'];
const TONES = ['웅장하고 서사적', '어둡고 묵직한', '가볍고 경쾌한', '긴장감 넘치는', '감성적이고 서정적', '하드보일드', '유머러스한'];

const CATEGORY_COLORS: Record<string, string> = {
  '배경': 'text-green-600 dark:text-green-400',
  '지리': 'text-green-600 dark:text-green-400',
  '배경/지리': 'text-green-600 dark:text-green-400',
  '사회': 'text-violet-600 dark:text-violet-400',
  '정치': 'text-violet-600 dark:text-violet-400',
  '사회/정치': 'text-violet-600 dark:text-violet-400',
  '사회/정치 체계': 'text-violet-600 dark:text-violet-400',
  '마법': 'text-purple-600 dark:text-purple-400',
  '기술': 'text-purple-600 dark:text-purple-400',
  '마법/기술': 'text-purple-600 dark:text-purple-400',
  '마법/기술 체계': 'text-purple-600 dark:text-purple-400',
  '역사': 'text-amber-600 dark:text-amber-400',
  '신화': 'text-amber-600 dark:text-amber-400',
  '역사/신화': 'text-amber-600 dark:text-amber-400',
  '문화': 'text-pink-600 dark:text-pink-400',
  '관습': 'text-pink-600 dark:text-pink-400',
  '문화/관습': 'text-pink-600 dark:text-pink-400',
  '핵심 갈등': 'text-red-600 dark:text-red-400',
  '갈등': 'text-red-600 dark:text-red-400',
  '핵심 갈등/규칙': 'text-red-600 dark:text-red-400',
};

interface Section {
  title: string;
  content: string;
}

function parseSections(text: string): Section[] {
  const parts = ('\n' + text).split(/\n##\s+/);
  return parts
    .map((part) => {
      const lines = part.split('\n');
      const title = lines[0].trim();
      const content = lines.slice(1).join('\n').trim();
      return { title, content };
    })
    .filter((s) => s.title && s.content);
}

function getSectionColor(title: string): string {
  for (const [key, color] of Object.entries(CATEGORY_COLORS)) {
    if (title.includes(key)) return color;
  }
  return 'text-gray-600 dark:text-gray-400';
}

interface WorldGeneratorPanelProps {
  projectId: string;
}

export default function WorldGeneratorPanel({ projectId }: WorldGeneratorPanelProps) {
  const [genre, setGenre] = useState('판타지');
  const [settingDesc, setSettingDesc] = useState('');
  const [keywords, setKeywords] = useState('');
  const [tone, setTone] = useState('');
  const [extra, setExtra] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedText, setGeneratedText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const sections = parseSections(generatedText);

  const handleGenerate = async () => {
    if (!settingDesc.trim()) {
      toast.error('배경 설명을 입력해주세요');
      return;
    }

    setIsGenerating(true);
    setGeneratedText('');

    abortRef.current = new AbortController();
    const token = localStorage.getItem('access_token');

    try {
      const response = await fetch(`${API_BASE_URL}/api/ai/generate-world`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ project_id: projectId, genre, setting_desc: settingDesc, keywords, tone, extra }),
        signal: abortRef.current.signal,
      });

      if (!response.ok) throw new Error('생성 실패');

      const reader = response.body?.getReader();
      if (!reader) throw new Error('스트림 없음');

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
                setGeneratedText(accumulated);
              }
            } catch {}
          }
        }
      }

      toast.success('세계관 생성 완료! 검토 후 저장하세요.');
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        toast.error('생성 중 오류가 발생했습니다');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
  };

  const handleSave = async () => {
    if (!generatedText.trim()) return;
    setIsSaving(true);
    const token = localStorage.getItem('access_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/save-world-rules`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ project_id: projectId, generated_text: generatedText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || '저장 실패');
      toast.success(`${data.saved}개 세계관 규칙이 저장되었습니다`);
      setGeneratedText('');
    } catch (err: any) {
      toast.error(err.message || '저장 중 오류가 발생했습니다');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Form */}
      <div className="space-y-3">
        {/* Genre */}
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">장르</label>
          <div className="flex flex-wrap gap-1.5">
            {GENRES.map((g) => (
              <button
                key={g}
                onClick={() => setGenre(g)}
                className={`text-xs px-2.5 py-1 rounded-full border transition ${
                  genre === g
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-emerald-400 dark:hover:border-emerald-500'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Setting description */}
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
            배경 설명 <span className="text-red-400">*</span>
          </label>
          <textarea
            value={settingDesc}
            onChange={(e) => setSettingDesc(e.target.value)}
            placeholder="예: 마법이 사라진 후 200년이 지난 중세 세계. 마법사 혈통이 박해받고 있으며, 주인공은 마지막 마법사의 후손..."
            rows={3}
            className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder-gray-400"
          />
        </div>

        {/* Advanced toggle */}
        <button
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
        >
          {showAdvanced ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          세부 설정 {showAdvanced ? '접기' : '펼치기'}
        </button>

        {showAdvanced && (
          <div className="space-y-3 pl-1">
            {/* Tone */}
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">분위기/톤</label>
              <div className="flex flex-wrap gap-1">
                {TONES.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTone(tone === t ? '' : t)}
                    className={`text-xs px-2 py-0.5 rounded border transition ${
                      tone === t
                        ? 'bg-gray-700 dark:bg-gray-300 border-gray-700 dark:border-gray-300 text-white dark:text-gray-900'
                        : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-gray-500'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Keywords */}
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">핵심 키워드</label>
              <input
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="예: 드래곤, 마법석, 황제의 비밀, 종말 예언"
                className="w-full px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder-gray-400"
              />
            </div>

            {/* Extra */}
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">추가 요청</label>
              <textarea
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder="예: 동양적 요소 포함, 마법은 대가가 필요한 시스템으로..."
                rows={2}
                className="w-full px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder-gray-400"
              />
            </div>
          </div>
        )}

        {/* Generate button */}
        <div className="flex gap-2">
          {isGenerating ? (
            <button
              onClick={handleStop}
              className="flex-1 px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-lg flex items-center justify-center gap-2 transition text-sm font-medium"
            >
              <RotateCcw size={15} className="animate-spin" />
              중지
            </button>
          ) : (
            <button
              onClick={handleGenerate}
              className="flex-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center justify-center gap-2 transition text-sm font-medium"
            >
              <Sparkles size={15} />
              세계관 생성
            </button>
          )}
        </div>
      </div>

      {/* Generated result */}
      {(isGenerating || generatedText) && (
        <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <Globe size={14} className="text-emerald-500" />
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">생성된 세계관</span>
              {isGenerating && (
                <span className="text-xs text-emerald-500 animate-pulse">생성 중...</span>
              )}
            </div>
            {!isGenerating && generatedText && (
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-1.5 text-xs px-3 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-md transition font-medium"
              >
                <Save size={12} />
                {isSaving ? '저장 중...' : '세계관에 저장'}
              </button>
            )}
          </div>

          <div className="max-h-[500px] overflow-y-auto p-3 space-y-4">
            {sections.length > 0 ? (
              sections.map((section, idx) => (
                <div key={idx} className="space-y-1.5">
                  <h3 className={`text-xs font-bold ${getSectionColor(section.title)}`}>
                    ## {section.title}
                  </h3>
                  <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                    {section.content}
                  </p>
                </div>
              ))
            ) : (
              <pre className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                {generatedText}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
