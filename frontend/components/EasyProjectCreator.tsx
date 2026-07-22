'use client';

import { useState } from 'react';
import { X, Sparkles, Loader2, RotateCcw, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { createProjectFromWizardData, WizardData } from '@/lib/projectCreation';
import { streamAIContent } from '@/lib/ai-stream';
import { branchesApi, chaptersApi } from '@/lib/api-client';

const GENRE_SHORTCUTS = [
  { emoji: '\u{1F5E1}', label: '판타지', genre: '판타지' },
  { emoji: '\u{1F495}', label: '로맨스', genre: '로맨스 판타지' },
  { emoji: '\u{1F52E}', label: '이세계', genre: '이세계' },
  { emoji: '\u{1F575}', label: '미스터리', genre: '공포/스릴러' },
  { emoji: '\u{2694}', label: '무협', genre: '무협' },
  { emoji: '\u{1F9DF}', label: '아포칼립스', genre: '아포칼립스' },
];

interface EasyProjectCreatorProps {
  onComplete: (projectId: string) => void;
  onCancel: () => void;
}

interface GeneratedData {
  title: string;
  genre: string;
  synopsis: string;
  heroName: string;
  heroRole: string;
  heroTraits: string[];
  heroDesc: string;
  worldSetting: string;
  worldRules: string;
  pov: string;
  tone: string;
  styleNote: string;
}

function parseJson(text: string): any {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}') + 1;
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(text.slice(start, end)); } catch { return null; }
}

export default function EasyProjectCreator({ onComplete, onCancel }: EasyProjectCreatorProps) {
  const [idea, setIdea] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [generatedData, setGeneratedData] = useState<GeneratedData | null>(null);
  const [streamingText, setStreamingText] = useState('');

  const generateStory = async (prompt: string) => {
    if (!prompt.trim()) { toast.error('어떤 이야기를 쓰고 싶은지 알려주세요'); return; }
    setIsGenerating(true);
    setGeneratedData(null);
    setStreamingText('');

    const aiPrompt = `사용자가 다음과 같은 이야기를 쓰고 싶어합니다:
"${prompt}"

이 아이디어를 바탕으로 웹소설 설정을 완성해주세요.
반드시 아래 JSON 형식으로만 반환하세요 (다른 텍스트 없이):

{
  "title": "매력적인 소설 제목",
  "genre": "장르 (판타지/현대 판타지/무협/SF/로맨스 판타지/현대물/역사물/공포/스릴러/이세계/아포칼립스 중 하나)",
  "synopsis": "3-4문장의 매력적인 시놉시스",
  "heroName": "주인공 한국어 이름",
  "heroRole": "역할 (예: 회귀자, 빙의 악녀, 각성자)",
  "heroTraits": ["성격특성1", "성격특성2", "성격특성3"],
  "heroDesc": "주인공 한 줄 소개",
  "worldSetting": "배경 설명 3-4문장",
  "worldRules": "핵심 세계관 규칙 2-3가지",
  "pov": "3인칭 제한",
  "tone": "분위기 (웅장하고 서사적/어둡고 묵직한/가볍고 경쾌한/긴장감 넘치는/감성적이고 서정적/유머러스한/담담하고 건조한 중 하나)",
  "styleNote": "글쓰기 지침 한 줄"
}`;

    try {
      const result = await streamAIContent(
        { projectId: 'wizard', message: aiPrompt },
        (text) => setStreamingText(text),
      );
      const parsed = parseJson(result);
      if (parsed && parsed.title) {
        setGeneratedData(parsed);
      } else {
        toast.error('AI 응답을 파싱할 수 없습니다. 다시 시도해주세요.');
      }
    } catch {
      toast.error('생성 중 오류가 발생했습니다');
    } finally {
      setIsGenerating(false);
      setStreamingText('');
    }
  };

  const handleGenreShortcut = (_genre: string, label: string) => {
    const prompt = `${label} 장르의 매력적인 웹소설`;
    setIdea(prompt);
    generateStory(prompt);
  };

  const handleCreate = async () => {
    if (!generatedData) return;
    setIsCreating(true);
    try {
      const wizardData: WizardData = {
        title: generatedData.title,
        genre: generatedData.genre,
        synopsis: generatedData.synopsis,
        heroName: generatedData.heroName,
        heroRole: generatedData.heroRole,
        heroTraits: generatedData.heroTraits,
        heroDesc: generatedData.heroDesc,
        worldSetting: generatedData.worldSetting,
        worldRules: generatedData.worldRules,
        pov: generatedData.pov,
        tone: generatedData.tone,
        styleNote: generatedData.styleNote,
      };
      const projectId = await createProjectFromWizardData(wizardData);

      // Create first chapter with AI opening
      const branchesRes = await branchesApi.listProjectBranches(projectId);
      if (branchesRes.data.length > 0) {
        const mainBranch = branchesRes.data[0];
        const chapterRes = await chaptersApi.createChapter({
          branch_id: mainBranch.id,
          title: '1화',
        });

        // Generate opening paragraphs
        try {
          const openingPrompt = `당신은 웹소설 작가입니다. 다음 설정으로 1화의 도입부 1~2문단을 작성해주세요.

제목: ${generatedData.title}
장르: ${generatedData.genre}
시놉시스: ${generatedData.synopsis}
주인공: ${generatedData.heroName} (${generatedData.heroRole})
배경: ${generatedData.worldSetting}
시점: ${generatedData.pov}
톤: ${generatedData.tone}

독자의 호기심을 끌 수 있는 인상적인 도입부를 써주세요. JSON이 아닌 순수 소설 텍스트만 반환하세요.`;
          let openingText = '';
          await streamAIContent(
            { projectId, chapterId: chapterRes.data.id, message: openingPrompt },
            (text) => { openingText = text; },
          );

          if (openingText.trim()) {
            const paragraphs = openingText.split('\n').filter((l: string) => l.trim());
            const content = {
              type: 'doc',
              content: paragraphs.map((p: string) => ({
                type: 'paragraph',
                content: [{ type: 'text', text: p }],
              })),
            };
            await chaptersApi.updateChapter(chapterRes.data.id, { content_json: content });
          }
        } catch {
          // Opening generation failed - chapter is still created, just empty
        }
      }

      toast.success('이야기가 준비되었습니다!');
      onComplete(projectId);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || '프로젝트 생성 실패');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles size={20} className="text-violet-500" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">새 이야기 만들기</h2>
          </div>
          <button onClick={onCancel} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">

          {!generatedData ? (
            <>
              {/* Idea input */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2">
                  어떤 이야기를 쓰고 싶으세요?
                </label>
                <textarea
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  placeholder="예: 마법학교에 입학한 평범한 소녀가 세계를 구하는 이야기..."
                  rows={3}
                  disabled={isGenerating}
                  className="w-full px-4 py-3 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-violet-500 placeholder-gray-400 leading-relaxed disabled:opacity-60"
                  autoFocus
                />
              </div>

              {/* Genre shortcuts */}
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">또는 빠르게 시작:</p>
                <div className="flex flex-wrap gap-2">
                  {GENRE_SHORTCUTS.map((g) => (
                    <button
                      key={g.label}
                      onClick={() => handleGenreShortcut(g.genre, g.label)}
                      disabled={isGenerating}
                      className="text-xs px-3 py-1.5 rounded-full border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-violet-400 hover:text-violet-600 dark:hover:text-violet-400 transition disabled:opacity-40"
                    >
                      {g.emoji} {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Streaming preview */}
              {isGenerating && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <Loader2 size={12} className="animate-spin" />
                    AI가 이야기를 구상하고 있습니다...
                  </div>
                  {streamingText && (
                    <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3 text-xs text-gray-600 dark:text-gray-400 max-h-32 overflow-y-auto leading-relaxed">
                      {streamingText.slice(0, 200)}...
                      <span className="inline-block w-1.5 h-3 bg-violet-500 ml-0.5 animate-pulse rounded-sm" />
                    </div>
                  )}
                </div>
              )}

              {/* Generate button */}
              {!isGenerating && (
                <button
                  onClick={() => generateStory(idea)}
                  disabled={!idea.trim()}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition"
                >
                  <Sparkles size={16} />
                  AI가 이야기 만들기
                </button>
              )}
            </>
          ) : (
            <>
              {/* Summary card */}
              <div className="space-y-3">
                <div className="bg-gradient-to-br from-violet-50 to-violet-50 dark:from-violet-900/20 dark:to-violet-900/20 border border-violet-200 dark:border-violet-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">{generatedData.title}</h3>
                      <span className="text-xs px-2 py-0.5 bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 rounded-full mt-1 inline-block">
                        {generatedData.genre}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{generatedData.synopsis}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">주인공</p>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{generatedData.heroName}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{generatedData.heroRole}</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">스타일</p>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{generatedData.pov}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{generatedData.tone}</p>
                  </div>
                </div>

                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">세계관</p>
                  <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed line-clamp-3">{generatedData.worldSetting}</p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between shrink-0">
          {generatedData ? (
            <>
              <button
                onClick={() => { setGeneratedData(null); setIdea(''); }}
                disabled={isCreating}
                className="flex items-center gap-1.5 px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition disabled:opacity-40"
              >
                <RotateCcw size={14} /> 다시 만들기
              </button>
              <button
                onClick={handleCreate}
                disabled={isCreating}
                className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition"
              >
                {isCreating ? <Loader2 size={14} className="animate-spin" /> : <ArrowRight size={14} />}
                {isCreating ? '만드는 중...' : '시작하기'}
              </button>
            </>
          ) : (
            <div className="w-full text-center">
              <button onClick={onCancel} className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition">
                취소
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
