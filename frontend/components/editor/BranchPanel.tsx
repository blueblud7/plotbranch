'use client';

import { useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { chaptersApi, branchesApi } from '@/lib/api-client';
import { toast } from 'sonner';
import BranchGraph from './BranchGraph/BranchGraph';

interface Chapter {
  id: string;
  title: string;
}

interface BranchPanelProps {
  projectId: string;
  branches: any[];
  chapters: Chapter[];
  currentChapter: any | null;
  onSelectBranch: (branchId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onBranchesChange: (branches: any[]) => void;
  onWidthChange?: (width: number) => void;
}

export default function BranchPanel({
  projectId,
  branches,
  chapters,
  currentChapter,
  onSelectBranch,
  onSelectChapter,
  onBranchesChange,
  onWidthChange,
}: BranchPanelProps) {
  const [expandedBranches, setExpandedBranches] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'list' | 'graph'>('list');

  const switchTab = (tab: 'list' | 'graph') => {
    setActiveTab(tab);
    onWidthChange?.(tab === 'graph' ? 480 : 256);
  };

  const toggleBranch = (branchId: string) => {
    setExpandedBranches((prev) =>
      prev.includes(branchId)
        ? prev.filter((id) => id !== branchId)
        : [...prev, branchId]
    );
    onSelectBranch(branchId);
  };

  const handleCreateBranch = async () => {
    const branchName = prompt('브랜치 이름을 입력하세요:');
    if (!branchName) return;

    try {
      await branchesApi.createBranch({
        project_id: projectId,
        name: branchName,
        is_main: false,
      });
      toast.success('브랜치가 생성되었습니다');
      const response = await branchesApi.listProjectBranches(projectId);
      onBranchesChange(response.data);
    } catch (error) {
      toast.error('브랜치 생성 실패');
    }
  };

  const handleCreateChapter = async (branchId: string) => {
    const title = prompt('챕터 제목을 입력하세요:');
    if (!title) return;

    try {
      await chaptersApi.createChapter({
        branch_id: branchId,
        title,
      });
      toast.success('챕터가 생성되었습니다');
      onSelectBranch(branchId);
    } catch (error) {
      toast.error('챕터 생성 실패');
    }
  };

  return (
    <div className="w-full h-full bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">브랜치</h2>
        <button
          onClick={handleCreateBranch}
          className="w-full px-3 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
        >
          + 신규 브랜치
        </button>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-gray-200 dark:border-gray-700 shrink-0">
        <button
          onClick={() => switchTab('list')}
          className={`flex-1 py-2 text-xs font-medium transition ${
            activeTab === 'list'
              ? 'border-b-2 border-blue-500 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          리스트
        </button>
        <button
          onClick={() => switchTab('graph')}
          className={`flex-1 py-2 text-xs font-medium transition ${
            activeTab === 'graph'
              ? 'border-b-2 border-blue-500 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          그래프
        </button>
      </div>

      {/* Content */}
      {activeTab === 'list' ? (
        <div className="flex-1 overflow-y-auto">
          {branches.length === 0 ? (
            <div className="p-4 text-center text-gray-500 dark:text-gray-400 text-sm">
              브랜치가 없습니다
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {branches.map((branch) => (
                <div key={branch.id} className="p-3">
                  {/* Branch Header */}
                  <button
                    onClick={() => toggleBranch(branch.id)}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform text-gray-600 dark:text-gray-400 ${
                        expandedBranches.includes(branch.id) ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                    <span className="font-medium text-sm text-gray-900 dark:text-gray-100">
                      {branch.is_main ? '⭐' : '○'} {branch.name}
                    </span>
                  </button>

                  {/* Chapter List */}
                  {expandedBranches.includes(branch.id) && (
                    <div className="ml-6 mt-2 space-y-1">
                      {chapters.length === 0 ? (
                        <p className="text-xs text-gray-500 dark:text-gray-400">챕터가 없습니다</p>
                      ) : (
                        chapters.map((chapter) => (
                          <button
                            key={chapter.id}
                            onClick={() => onSelectChapter(chapter.id)}
                            className={`w-full text-left px-2 py-1 text-sm rounded transition ${
                              currentChapter?.id === chapter.id
                                ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 font-medium'
                                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                            }`}
                          >
                            {chapter.title}
                          </button>
                        ))
                      )}

                      {/* Add Chapter */}
                      <button
                        onClick={() => handleCreateChapter(branch.id)}
                        className="w-full text-left px-2 py-1 text-xs text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 transition"
                      >
                        <Plus size={14} /> 챕터 추가
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-hidden">
          <BranchGraph
            projectId={projectId}
            branches={branches}
            currentChapterId={currentChapter?.id}
            onSelectChapter={onSelectChapter}
            onBranchesChange={onBranchesChange}
          />
        </div>
      )}
    </div>
  );
}
