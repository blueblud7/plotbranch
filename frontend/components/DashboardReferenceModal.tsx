'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Trash2, ChevronDown, ChevronRight, Loader2, Plus, X } from 'lucide-react';
import { aiChatApi } from '@/lib/api-client';
import { toast } from 'sonner';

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

interface DashboardReferenceModalProps {
  projectId: string;
  projectTitle: string;
  onClose: () => void;
}

const ANALYSIS_LABELS: Record<string, string> = {
  narrative_techniques: '서사 기법',
  descriptive_style: '묘사 스타일',
  dialogue_style: '대화 기법',
  pov_and_voice: '시점/화법',
  pacing: '리듬/문장',
};

export default function DashboardReferenceModal({ projectId, projectTitle, onClose }: DashboardReferenceModalProps) {
  const [references, setReferences] = useState<Reference[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [sourceTitle, setSourceTitle] = useState('');
  const [referenceText, setReferenceText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    loadReferences();
  }, [projectId]);

  const loadReferences = async () => {
    setIsLoading(true);
    try {
      const response = await aiChatApi.listReferences(projectId);
      setReferences(response.data);
    } catch {
      toast.error('참고자료를 불러올 수 없습니다');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!sourceTitle.trim()) {
      toast.error('제목을 입력해주세요');
      return;
    }
    if (!referenceText.trim()) {
      toast.error('텍스트를 붙여넣어주세요');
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

      toast.success('참고자료 분석 완료');
      setSourceTitle('');
      setReferenceText('');
      setShowForm(false);
      await loadReferences();
      if (response.data.id) {
        setExpandedId(response.data.id);
      }
    } catch {
      toast.error('분석에 실패했습니다');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('이 참고자료를 삭제하시겠습니까?')) return;
    try {
      await aiChatApi.deleteReference(id);
      toast.success('삭제되었습니다');
      if (expandedId === id) setExpandedId(null);
      await loadReferences();
    } catch {
      toast.error('삭제에 실패했습니다');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen size={18} className="text-purple-500" />
            <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
              {projectTitle} 참고자료
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Add form toggle */}
          {!showForm ? (
            <button
              onClick={() => setShowForm(true)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-purple-50 dark:bg-purple-900/20 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-purple-600 dark:text-purple-400 rounded-xl border border-purple-200 dark:border-purple-800 transition"
            >
              <Plus size={15} />
              새 참고자료 추가
            </button>
          ) : (
            <div className="space-y-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">새 참고자료</p>
              <input
                type="text"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                placeholder="제목 (예: 김영하 - 살인자의 기억법)"
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              <textarea
                value={referenceText}
                onChange={(e) => setReferenceText(e.target.value)}
                placeholder="분석할 텍스트를 붙여넣으세요..."
                rows={5}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
              />
              {referenceText && (
                <p className="text-xs text-gray-400 dark:text-gray-500 text-right">{referenceText.length.toLocaleString()}자</p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={handleAnalyze}
                  disabled={isAnalyzing}
                  className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg transition"
                >
                  {isAnalyzing ? (
                    <><Loader2 size={14} className="animate-spin" />분석 중...</>
                  ) : (
                    <><BookOpen size={14} />AI 분석 시작</>
                  )}
                </button>
                <button
                  onClick={() => { setShowForm(false); setSourceTitle(''); setReferenceText(''); }}
                  className="px-4 py-2 text-sm bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg transition"
                >
                  취소
                </button>
              </div>
            </div>
          )}

          {/* Reference list */}
          {isLoading ? (
            <div className="flex items-center justify-center py-8 text-gray-400">
              <Loader2 size={20} className="animate-spin" />
            </div>
          ) : references.length === 0 ? (
            <p className="text-sm text-center text-gray-400 dark:text-gray-500 py-6">
              저장된 참고자료가 없습니다
            </p>
          ) : (
            <div className="space-y-2">
              {references.map((ref) => (
                <div key={ref.id} className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                  {/* Card header */}
                  <div
                    className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition"
                    onClick={() => setExpandedId(expandedId === ref.id ? null : ref.id)}
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {expandedId === ref.id
                        ? <ChevronDown size={14} className="text-gray-400 shrink-0" />
                        : <ChevronRight size={14} className="text-gray-400 shrink-0" />}
                      <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                        {ref.source_title}
                      </span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(ref.id); }}
                      className="p-1.5 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition shrink-0 ml-2"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {/* Expanded analysis */}
                  {expandedId === ref.id && (
                    <div className="px-4 pb-4 space-y-3 border-t border-gray-100 dark:border-gray-700/50">
                      {Object.entries(ANALYSIS_LABELS).map(([key, label]) => {
                        const value = ref.analysis[key as keyof ReferenceAnalysis];
                        if (!value) return null;
                        return (
                          <div key={key} className="mt-3">
                            <p className="text-xs font-semibold text-purple-600 dark:text-purple-400 mb-0.5">{label}</p>
                            <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">{value}</p>
                          </div>
                        );
                      })}
                      {ref.analysis.summary && (
                        <div className="mt-2 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                          <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 mb-0.5">핵심 요약</p>
                          <p className="text-xs text-purple-600 dark:text-purple-400 leading-relaxed">{ref.analysis.summary}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
