'use client';

import { useState } from 'react';
import { aiChatApi, chaptersApi, branchesApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { Wand2, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

interface PlotChapter {
  index: number;
  title: string;
  summary: string;
  key_events: string[];
}

interface PlotGeneratorPanelProps {
  projectId: string;
}

const GENRES = ['판타지', '로맨스', 'SF', '미스터리', '현대물', '역사', '스릴러', '기타'];

export default function PlotGeneratorPanel({ projectId }: PlotGeneratorPanelProps) {
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('판타지');
  const [synopsis, setSynopsis] = useState('');
  const [chapterCount, setChapterCount] = useState(10);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [plotChapters, setPlotChapters] = useState<PlotChapter[]>([]);
  const [rawBuffer, setRawBuffer] = useState('');
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const handleGenerate = async () => {
    if (!synopsis.trim()) {
      toast.error('시놉시스를 입력해주세요');
      return;
    }

    setIsGenerating(true);
    setPlotChapters([]);
    setRawBuffer('');
    let buffer = '';

    try {
      await aiChatApi.generatePlotStream(
        {
          project_id: projectId,
          title: title || '무제',
          genre,
          synopsis,
          chapter_count: chapterCount,
        },
        (chunk: string) => {
          buffer += chunk;
          setRawBuffer(buffer);

          // Try to parse complete JSON as it streams
          try {
            const jsonStart = buffer.indexOf('{');
            const jsonEnd = buffer.lastIndexOf('}') + 1;
            if (jsonStart >= 0 && jsonEnd > jsonStart) {
              const jsonStr = buffer.slice(jsonStart, jsonEnd);
              const data = JSON.parse(jsonStr);
              if (data.chapters && Array.isArray(data.chapters)) {
                setPlotChapters(data.chapters);
              }
            }
          } catch {
            // JSON not complete yet, keep buffering
          }
        }
      );

      // Final parse after streaming completes
      try {
        const jsonStart = buffer.indexOf('{');
        const jsonEnd = buffer.lastIndexOf('}') + 1;
        if (jsonStart >= 0 && jsonEnd > jsonStart) {
          const data = JSON.parse(buffer.slice(jsonStart, jsonEnd));
          if (data.chapters && Array.isArray(data.chapters)) {
            setPlotChapters(data.chapters);
          }
        }
      } catch {
        toast.error('플롯 파싱에 실패했습니다. 다시 시도해주세요.');
      }
    } catch (error) {
      console.error('Plot generation error:', error);
      toast.error('플롯 생성 중 오류가 발생했습니다');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCreateChapters = async () => {
    if (plotChapters.length === 0) return;

    setIsCreating(true);
    try {
      // Get or create main branch
      const branchesRes = await branchesApi.listProjectBranches(projectId);
      let targetBranchId: string;

      if (branchesRes.data.length > 0) {
        const mainBranch = branchesRes.data.find((b: any) => b.is_main) || branchesRes.data[0];
        targetBranchId = mainBranch.id;
      } else {
        const newBranch = await branchesApi.createBranch({
          project_id: projectId,
          name: '메인',
          is_main: true,
        });
        targetBranchId = newBranch.data.id;
      }

      // Create chapters sequentially
      for (const ch of plotChapters) {
        const contentJson = {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: ch.summary }],
            },
            ...(ch.key_events.length > 0 ? [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: '\n[핵심 사건]' }],
              },
              ...ch.key_events.map((event) => ({
                type: 'paragraph',
                content: [{ type: 'text', text: `• ${event}` }],
              })),
            ] : []),
          ],
        };

        await chaptersApi.createChapter({
          branch_id: targetBranchId,
          title: `${ch.index}. ${ch.title}`,
          content_json: contentJson,
        });
      }

      toast.success(`${plotChapters.length}개 챕터가 생성되었습니다! 좌측 패널에서 확인하세요.`);
    } catch (error) {
      console.error('Chapter creation error:', error);
      toast.error('챕터 생성 중 오류가 발생했습니다');
    } finally {
      setIsCreating(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500';
  const labelCls = 'block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1';

  return (
    <div className="space-y-4">
      {/* Input Form */}
      <div className="space-y-3">
        <div>
          <label className={labelCls}>작품 제목</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="제목을 입력하세요"
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>장르</label>
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className={inputCls}
          >
            {GENRES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelCls}>시놉시스 *</label>
          <textarea
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            placeholder="이야기의 핵심 내용을 간략히 설명해주세요..."
            rows={4}
            className={inputCls + ' resize-none'}
          />
        </div>

        <div>
          <label className={labelCls}>챕터 수: {chapterCount}개</label>
          <input
            type="range"
            min={3}
            max={20}
            value={chapterCount}
            onChange={(e) => setChapterCount(Number(e.target.value))}
            className="w-full accent-accent-600"
          />
          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
            <span>3</span>
            <span>20</span>
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating || !synopsis.trim()}
          className="w-full px-4 py-2.5 bg-accent-600 hover:bg-accent-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium text-sm"
        >
          <Wand2 size={16} />
          {isGenerating ? '플롯 생성 중...' : '플롯 생성'}
        </button>
      </div>

      {/* Streaming progress indicator */}
      {isGenerating && rawBuffer && plotChapters.length === 0 && (
        <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 bg-accent-500 rounded-full animate-pulse" />
            <span>AI가 플롯을 생성하고 있습니다...</span>
          </div>
        </div>
      )}

      {/* Plot Results */}
      {plotChapters.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
              생성된 플롯 ({plotChapters.length}챕터)
            </p>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {plotChapters.map((ch) => (
              <div
                key={ch.index}
                className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden"
              >
                <button
                  onClick={() => setExpandedIndex(expandedIndex === ch.index ? null : ch.index)}
                  className="w-full flex items-center justify-between px-3 py-2.5 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 transition text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0 text-xs font-bold text-accent-600 dark:text-accent-400 w-5">
                      {ch.index}
                    </span>
                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                      {ch.title}
                    </span>
                  </div>
                  {expandedIndex === ch.index ? (
                    <ChevronUp size={14} className="shrink-0 text-gray-500" />
                  ) : (
                    <ChevronDown size={14} className="shrink-0 text-gray-500" />
                  )}
                </button>

                {expandedIndex === ch.index && (
                  <div className="px-3 py-2 space-y-2">
                    <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                      {ch.summary}
                    </p>
                    {ch.key_events && ch.key_events.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">핵심 사건</p>
                        <ul className="space-y-0.5">
                          {ch.key_events.map((event, i) => (
                            <li key={i} className="text-xs text-gray-600 dark:text-gray-400 flex gap-1">
                              <span className="shrink-0">•</span>
                              <span>{event}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            onClick={handleCreateChapters}
            disabled={isCreating}
            className="w-full px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium text-sm"
          >
            <BookOpen size={16} />
            {isCreating ? '챕터 생성 중...' : '이 플롯으로 챕터 생성'}
          </button>
        </div>
      )}
    </div>
  );
}
