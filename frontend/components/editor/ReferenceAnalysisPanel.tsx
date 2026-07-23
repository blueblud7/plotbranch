'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Trash2, ChevronDown, ChevronRight, BarChart3, Loader2, Plus, Upload, FileText } from 'lucide-react';
import { aiChatApi, filesApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { useRef } from 'react';

interface ReferenceAnalysis {
  narrative_techniques: string;
  descriptive_style: string;
  dialogue_style: string;
  pov_and_voice: string;
  pacing: string;
  summary: string;
}

interface Reference {
  id: string;
  source_title: string;
  original_text: string;
  analysis: ReferenceAnalysis;
  created_at: string | null;
}

interface ComparisonItem {
  score: string;
  feedback: string;
}

interface ComparisonResult {
  reference_title: string;
  comparison: {
    narrative: ComparisonItem;
    description: ComparisonItem;
    dialogue: ComparisonItem;
    pov: ComparisonItem;
    pacing: ComparisonItem;
    overall_advice: string;
  };
}

interface ReferenceAnalysisPanelProps {
  projectId: string;
  chapterContent?: string;
}

const ANALYSIS_LABELS: Record<string, string> = {
  narrative_techniques: '서사 기법',
  descriptive_style: '묘사 스타일',
  dialogue_style: '대화 기법',
  pov_and_voice: '시점/화법',
  pacing: '리듬/문장',
};

const COMPARISON_LABELS: Record<string, string> = {
  narrative: '서사',
  description: '묘사',
  dialogue: '대화',
  pov: '시점',
  pacing: '리듬',
};

function scoreColor(score: string) {
  switch (score) {
    case 'A': return 'text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30';
    case 'B': return 'text-accent-600 dark:text-accent-400 bg-accent-100 dark:bg-accent-900/30';
    case 'C': return 'text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-900/30';
    case 'D': return 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30';
    default: return 'text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-800';
  }
}

export default function ReferenceAnalysisPanel({ projectId, chapterContent = '' }: ReferenceAnalysisPanelProps) {
  const [sourceTitle, setSourceTitle] = useState('');
  const [referenceText, setReferenceText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parsedFileName, setParsedFileName] = useState('');
  const [references, setReferences] = useState<Reference[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [comparingId, setComparingId] = useState<string | null>(null);
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [showInput, setShowInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['txt', 'md', 'pdf', 'epub'].includes(ext || '')) {
      toast.error('TXT, MD, PDF, EPUB 파일만 지원합니다');
      return;
    }

    setIsParsing(true);
    setParsedFileName('');
    try {
      const res = await filesApi.parseFile(file);
      const { text, filename, char_count, truncated } = res.data;
      setReferenceText(text);
      setParsedFileName(filename);
      if (!sourceTitle) setSourceTitle(filename.replace(/\.[^.]+$/, ''));
      if (truncated) {
        toast.info(`파일이 커서 앞 ${char_count.toLocaleString()}자만 로드되었습니다`);
      } else {
        toast.success(`${char_count.toLocaleString()}자 로드 완료`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || '파일 읽기 실패');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    loadReferences();
  }, [projectId]);

  const loadReferences = async () => {
    try {
      const response = await aiChatApi.listReferences(projectId);
      setReferences(response.data);
    } catch (error) {
      console.error('Failed to load references:', error);
    }
  };

  const handleAnalyze = async () => {
    if (!sourceTitle.trim()) {
      toast.error('출처/제목을 입력해주세요');
      return;
    }
    if (!referenceText.trim()) {
      toast.error('레퍼런스 텍스트를 붙여넣어주세요');
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await aiChatApi.analyzeReference({
        project_id: projectId,
        reference_text: referenceText,
        source_title: sourceTitle,
      });

      if (response.data.error) {
        toast.error(response.data.error);
        return;
      }

      toast.success('레퍼런스 분석 완료');
      setSourceTitle('');
      setReferenceText('');
      setShowInput(false);
      await loadReferences();
      // Auto-expand newly created reference
      if (response.data.id) {
        setExpandedId(response.data.id);
      }
    } catch (error) {
      console.error('Reference analysis failed:', error);
      toast.error('레퍼런스 분석에 실패했습니다');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('이 레퍼런스를 삭제하시겠습니까?')) return;

    try {
      await aiChatApi.deleteReference(id);
      toast.success('레퍼런스가 삭제되었습니다');
      if (expandedId === id) setExpandedId(null);
      if (comparisonResult?.reference_title) setComparisonResult(null);
      await loadReferences();
    } catch (error) {
      console.error('Failed to delete reference:', error);
      toast.error('삭제에 실패했습니다');
    }
  };

  const handleCompare = async (ref: Reference) => {
    if (!chapterContent.trim()) {
      toast.error('현재 챕터에 내용이 없습니다. 먼저 글을 작성해주세요.');
      return;
    }

    setComparingId(ref.id);
    setComparisonResult(null);
    try {
      const response = await aiChatApi.compareReference({
        project_id: projectId,
        reference_id: ref.id,
        user_text: chapterContent,
      });

      if (response.data.error) {
        toast.error(response.data.error);
        return;
      }

      setComparisonResult(response.data);
    } catch (error) {
      console.error('Comparison failed:', error);
      toast.error('비교 분석에 실패했습니다');
    } finally {
      setComparingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Add Reference Button / Input Area */}
      {!showInput ? (
        <button
          onClick={() => setShowInput(true)}
          className="w-full px-3 py-2 text-sm bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-900/50 text-purple-600 dark:text-purple-400 rounded-lg transition font-medium flex items-center justify-center gap-2"
        >
          <Plus size={16} />
          레퍼런스 추가
        </button>
      ) : (
        <div className="space-y-2 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
          <input
            type="text"
            value={sourceTitle}
            onChange={(e) => setSourceTitle(e.target.value)}
            placeholder="출처/제목 (예: 김영하 - 살인자의 기억법)"
            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          />

          {/* File Upload Zone */}
          <div
            className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-3 text-center cursor-pointer hover:border-purple-400 dark:hover:border-purple-500 transition"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.pdf,.epub"
              className="hidden"
              onChange={handleFileUpload}
            />
            {isParsing ? (
              <div className="flex items-center justify-center gap-2 text-purple-500">
                <Loader2 size={14} className="animate-spin" />
                <span className="text-xs">파일 읽는 중...</span>
              </div>
            ) : parsedFileName ? (
              <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400">
                <FileText size={14} />
                <span className="text-xs font-medium">{parsedFileName}</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 text-gray-400 dark:text-gray-500">
                <Upload size={14} />
                <span className="text-xs">TXT · MD · PDF · EPUB 파일 업로드</span>
              </div>
            )}
          </div>

          <p className="text-xs text-gray-400 dark:text-gray-500 text-center">또는</p>

          <textarea
            value={referenceText}
            onChange={(e) => setReferenceText(e.target.value)}
            placeholder="텍스트를 직접 붙여넣으세요..."
            rows={4}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
          />
          {referenceText && (
            <p className="text-xs text-gray-400 dark:text-gray-500 text-right">
              {referenceText.length.toLocaleString()}자
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="flex-1 px-3 py-1.5 text-sm bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg transition font-medium flex items-center justify-center gap-1.5"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  분석 중...
                </>
              ) : (
                <>
                  <BookOpen size={14} />
                  분석하기
                </>
              )}
            </button>
            <button
              onClick={() => { setShowInput(false); setSourceTitle(''); setReferenceText(''); setParsedFileName(''); }}
              className="px-3 py-1.5 text-sm bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg transition"
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* Saved References Library */}
      {references.length === 0 ? (
        <p className="text-xs text-gray-500 dark:text-gray-500 text-center py-2">
          저장된 레퍼런스가 없습니다
        </p>
      ) : (
        <div className="space-y-2">
          {references.map((ref) => (
            <div
              key={ref.id}
              className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden"
            >
              {/* Card Header */}
              <div
                className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition"
                onClick={() => setExpandedId(expandedId === ref.id ? null : ref.id)}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {expandedId === ref.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    {ref.source_title}
                  </span>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDelete(ref.id); }}
                  className="p-1 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {/* Expanded Content */}
              {expandedId === ref.id && (
                <div className="px-3 pb-3 space-y-2 border-t border-gray-100 dark:border-gray-700/50">
                  {/* Analysis Items */}
                  {Object.entries(ANALYSIS_LABELS).map(([key, label]) => {
                    const value = ref.analysis[key as keyof ReferenceAnalysis];
                    if (!value) return null;
                    return (
                      <div key={key} className="mt-2">
                        <p className="text-xs font-semibold text-purple-600 dark:text-purple-400 mb-0.5">{label}</p>
                        <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">{value}</p>
                      </div>
                    );
                  })}

                  {/* Summary */}
                  {ref.analysis.summary && (
                    <div className="mt-2 p-2 bg-purple-50 dark:bg-purple-900/20 rounded">
                      <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 mb-0.5">핵심 요약</p>
                      <p className="text-xs text-purple-600 dark:text-purple-400">{ref.analysis.summary}</p>
                    </div>
                  )}

                  {/* Compare Button */}
                  <button
                    onClick={() => handleCompare(ref)}
                    disabled={comparingId === ref.id}
                    className="w-full mt-2 px-3 py-1.5 text-xs bg-accent-100 dark:bg-accent-900/30 hover:bg-accent-200 dark:hover:bg-accent-900/50 disabled:opacity-50 text-accent-600 dark:text-accent-400 rounded-lg transition font-medium flex items-center justify-center gap-1.5"
                  >
                    {comparingId === ref.id ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        비교 분석 중...
                      </>
                    ) : (
                      <>
                        <BarChart3 size={12} />
                        내 글과 비교
                      </>
                    )}
                  </button>

                  {/* Comparison Result (shown inline under the compared reference) */}
                  {comparisonResult && comparisonResult.reference_title === ref.source_title && (
                    <div className="mt-2 p-2 bg-accent-50 dark:bg-accent-900/20 rounded-lg space-y-2">
                      <p className="text-xs font-semibold text-accent-700 dark:text-accent-300">비교 분석 결과</p>

                      {Object.entries(COMPARISON_LABELS).map(([key, label]) => {
                        const item = comparisonResult.comparison[key as keyof typeof comparisonResult.comparison];
                        if (!item || typeof item === 'string') return null;
                        const comp = item as ComparisonItem;
                        return (
                          <div key={key} className="flex items-start gap-2">
                            <span className={`shrink-0 text-xs font-bold px-1.5 py-0.5 rounded ${scoreColor(comp.score)}`}>
                              {comp.score}
                            </span>
                            <div className="min-w-0">
                              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">{label}: </span>
                              <span className="text-xs text-gray-600 dark:text-gray-400">{comp.feedback}</span>
                            </div>
                          </div>
                        );
                      })}

                      {comparisonResult.comparison.overall_advice && (
                        <div className="pt-1 border-t border-accent-200 dark:border-accent-800">
                          <p className="text-xs font-semibold text-accent-700 dark:text-accent-300 mb-0.5">종합 조언</p>
                          <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                            {comparisonResult.comparison.overall_advice}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
