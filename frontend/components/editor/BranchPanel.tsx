'use client';

import { useState } from 'react';
import { ChevronDown, Plus, BookMarked, Layers, Globe } from 'lucide-react';
import { chaptersApi, branchesApi, volumesApi } from '@/lib/api-client';
import { toast } from 'sonner';
import BranchGraph from './BranchGraph/BranchGraph';
import WorldGeneratorPanel from './WorldGeneratorPanel';

interface Chapter {
  id: string;
  title: string;
  volume_id?: string | null;
}

interface Volume {
  id: string;
  branch_id: string;
  title: string;
  order_index: number;
  description?: string;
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
  const [activeTab, setActiveTab] = useState<'list' | 'graph' | 'world'>('list');
  // volumes per branch: { [branchId]: Volume[] }
  const [branchVolumes, setBranchVolumes] = useState<Record<string, Volume[]>>({});
  const [expandedVolumes, setExpandedVolumes] = useState<string[]>([]);

  const switchTab = (tab: 'list' | 'graph' | 'world') => {
    setActiveTab(tab);
    if (tab === 'graph') onWidthChange?.(480);
    else if (tab === 'world') onWidthChange?.(400);
    else onWidthChange?.(256);
  };

  const loadVolumes = async (branchId: string) => {
    try {
      const res = await volumesApi.listBranchVolumes(branchId);
      setBranchVolumes((prev) => ({ ...prev, [branchId]: res.data }));
    } catch {
      // silent
    }
  };

  const toggleBranch = (branchId: string) => {
    const isExpanding = !expandedBranches.includes(branchId);
    setExpandedBranches((prev) =>
      isExpanding ? [...prev, branchId] : prev.filter((id) => id !== branchId)
    );
    onSelectBranch(branchId);
    if (isExpanding) loadVolumes(branchId);
  };

  const toggleVolume = (volumeId: string) => {
    setExpandedVolumes((prev) =>
      prev.includes(volumeId) ? prev.filter((id) => id !== volumeId) : [...prev, volumeId]
    );
  };

  const handleCreateBranch = async () => {
    const branchName = prompt('브랜치 이름을 입력하세요:');
    if (!branchName) return;
    try {
      await branchesApi.createBranch({ project_id: projectId, name: branchName, is_main: false });
      toast.success('브랜치가 생성되었습니다');
      const response = await branchesApi.listProjectBranches(projectId);
      onBranchesChange(response.data);
    } catch {
      toast.error('브랜치 생성 실패');
    }
  };

  const handleCreateVolume = async (branchId: string) => {
    const title = prompt('볼륨 이름을 입력하세요 (예: 1부, Arc 1):');
    if (!title) return;
    try {
      await volumesApi.createVolume({ branch_id: branchId, title });
      toast.success('볼륨이 생성되었습니다');
      await loadVolumes(branchId);
    } catch {
      toast.error('볼륨 생성 실패');
    }
  };

  const handleCreateChapter = async (branchId: string, volumeId?: string) => {
    const title = prompt('챕터 제목을 입력하세요:');
    if (!title) return;
    try {
      const res = await chaptersApi.createChapter({ branch_id: branchId, title });
      // If created inside a volume, assign it
      if (volumeId && res.data?.id) {
        await volumesApi.assignChapter(volumeId, res.data.id);
      }
      toast.success('챕터가 생성되었습니다');
      onSelectBranch(branchId);
    } catch {
      toast.error('챕터 생성 실패');
    }
  };

  const handleAssignVolume = async (chapterId: string, volumeId: string, branchId: string) => {
    try {
      await volumesApi.assignChapter(volumeId, chapterId);
      toast.success('챕터가 볼륨에 배정되었습니다');
      onSelectBranch(branchId); // refresh chapters
    } catch {
      toast.error('배정 실패');
    }
  };

  // Group chapters by volume
  const groupChapters = (branchId: string) => {
    const volumes = branchVolumes[branchId] || [];
    const chaptersInBranch = chapters; // all chapters for current branch

    const byVolume: Record<string, Chapter[]> = {};
    const unassigned: Chapter[] = [];

    for (const ch of chaptersInBranch) {
      if (ch.volume_id) {
        byVolume[ch.volume_id] = byVolume[ch.volume_id] || [];
        byVolume[ch.volume_id].push(ch);
      } else {
        unassigned.push(ch);
      }
    }
    return { volumes, byVolume, unassigned };
  };

  const ChapterButton = ({ chapter, branchId }: { chapter: Chapter; branchId: string }) => {
    const volumes = branchVolumes[branchId] || [];
    return (
      <div className="group relative flex items-center">
        <button
          onClick={() => onSelectChapter(chapter.id)}
          className={`flex-1 text-left px-2 py-1 text-sm rounded transition ${
            currentChapter?.id === chapter.id
              ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 font-medium'
              : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          {chapter.title}
        </button>
        {/* Assign to volume dropdown */}
        {volumes.length > 0 && (
          <select
            className="hidden group-hover:block absolute right-0 top-0 text-xs bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow z-10 max-w-[100px]"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handleAssignVolume(chapter.id, e.target.value, branchId);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <option value="" disabled>볼륨 배정</option>
            {volumes.map((v) => (
              <option key={v.id} value={v.id}>{v.title}</option>
            ))}
          </select>
        )}
      </div>
    );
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
        <button
          onClick={() => switchTab('world')}
          className={`flex-1 py-2 text-xs font-medium transition ${
            activeTab === 'world'
              ? 'border-b-2 border-blue-500 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          세계관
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
              {branches.map((branch) => {
                const { volumes, byVolume, unassigned } = groupChapters(branch.id);
                const isExpanded = expandedBranches.includes(branch.id);

                return (
                  <div key={branch.id} className="p-3">
                    {/* Branch Header */}
                    <button
                      onClick={() => toggleBranch(branch.id)}
                      className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                    >
                      <ChevronDown
                        size={16}
                        className={`transition-transform text-gray-600 dark:text-gray-400 ${
                          isExpanded ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                      <span className="font-medium text-sm text-gray-900 dark:text-gray-100">
                        {branch.is_main ? '⭐' : '○'} {branch.name}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="ml-4 mt-2 space-y-1">
                        {/* Volumes */}
                        {volumes.map((volume) => (
                          <div key={volume.id} className="space-y-0.5">
                            {/* Volume header */}
                            <button
                              onClick={() => toggleVolume(volume.id)}
                              className="w-full flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded transition"
                            >
                              <Layers size={12} />
                              <ChevronDown
                                size={12}
                                className={`transition-transform ${
                                  expandedVolumes.includes(volume.id) ? 'rotate-0' : '-rotate-90'
                                }`}
                              />
                              {volume.title}
                              <span className="ml-auto text-gray-400 font-normal">
                                {(byVolume[volume.id] || []).length}화
                              </span>
                            </button>

                            {/* Chapters in volume */}
                            {expandedVolumes.includes(volume.id) && (
                              <div className="ml-4 space-y-0.5">
                                {(byVolume[volume.id] || []).map((ch) => (
                                  <ChapterButton key={ch.id} chapter={ch} branchId={branch.id} />
                                ))}
                                <button
                                  onClick={() => handleCreateChapter(branch.id, volume.id)}
                                  className="w-full text-left px-2 py-1 text-xs text-gray-400 hover:text-purple-500 flex items-center gap-1 transition"
                                >
                                  <Plus size={12} /> 이 볼륨에 챕터 추가
                                </button>
                              </div>
                            )}
                          </div>
                        ))}

                        {/* Unassigned chapters */}
                        {unassigned.length > 0 && (
                          <div className="space-y-0.5">
                            {volumes.length > 0 && (
                              <p className="px-2 text-xs text-gray-400 dark:text-gray-500 mt-2">미분류</p>
                            )}
                            {unassigned.map((ch) => (
                              <ChapterButton key={ch.id} chapter={ch} branchId={branch.id} />
                            ))}
                          </div>
                        )}

                        {/* Action buttons */}
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => handleCreateChapter(branch.id)}
                            className="flex-1 text-left px-2 py-1 text-xs text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 transition"
                          >
                            <Plus size={12} /> 챕터
                          </button>
                          <button
                            onClick={() => handleCreateVolume(branch.id)}
                            className="flex-1 text-left px-2 py-1 text-xs text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 flex items-center gap-1 transition"
                          >
                            <BookMarked size={12} /> 볼륨
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'graph' ? (
        <div className="flex-1 overflow-hidden">
          <BranchGraph
            projectId={projectId}
            branches={branches}
            currentChapterId={currentChapter?.id}
            onSelectChapter={onSelectChapter}
            onBranchesChange={onBranchesChange}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4">
          <WorldGeneratorPanel projectId={projectId} />
        </div>
      )}
    </div>
  );
}
