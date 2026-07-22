'use client';

import { useState } from 'react';
import { ChevronDown, Plus, BookMarked, Layers, Download, BarChart2, X } from 'lucide-react';
import { chaptersApi, branchesApi, volumesApi, exportApi } from '@/lib/api-client';
import { toast } from 'sonner';
import BranchGraph from './BranchGraph/BranchGraph';
import WorldGeneratorPanel from './WorldGeneratorPanel';

interface Chapter {
  id: string;
  title: string;
  word_count?: number;
  volume_id?: string | null;
}

interface BranchStats {
  branch_id: string;
  branch_name: string;
  is_main: boolean;
  chapter_count: number;
  word_count: number;
  chapters: { id: string; title: string; word_count: number }[];
}

interface ProjectStats {
  project_title: string;
  branch_count: number;
  total_chapters: number;
  total_word_count: number;
  branches: BranchStats[];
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
  const [stats, setStats] = useState<ProjectStats | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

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

  const handleExport = async (branchId?: string) => {
    setIsExporting(true);
    try {
      const res = await exportApi.exportProject(projectId, branchId);
      const blob = new Blob([res.data], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `export.txt`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('내보내기 완료');
    } catch {
      toast.error('내보내기 실패');
    } finally {
      setIsExporting(false);
    }
  };

  const handleShowStats = async () => {
    try {
      const res = await exportApi.getStats(projectId);
      setStats(res.data);
      setShowStats(true);
    } catch {
      toast.error('통계를 불러올 수 없습니다');
    }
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
              ? 'bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 font-medium'
              : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <span className="flex-1 truncate">{chapter.title}</span>
          {chapter.word_count != null && chapter.word_count > 0 && (
            <span className="ml-1 text-xs text-gray-400 dark:text-gray-500 shrink-0">{chapter.word_count.toLocaleString()}</span>
          )}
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
    <div className="relative w-full h-full bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">브랜치</h2>
          <div className="flex gap-1">
            <button
              onClick={handleShowStats}
              title="글쓰기 통계"
              className="p-1.5 rounded text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
            >
              <BarChart2 size={15} />
            </button>
            <button
              onClick={() => handleExport()}
              disabled={isExporting}
              title="TXT로 내보내기"
              className="p-1.5 rounded text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 transition"
            >
              <Download size={15} />
            </button>
          </div>
        </div>
        <button
          onClick={handleCreateBranch}
          className="w-full px-3 py-2 text-sm bg-violet-600 hover:bg-violet-700 text-white rounded-lg transition"
        >
          + 신규 브랜치
        </button>
      </div>

      {/* Stats Modal */}
      {showStats && stats && (
        <div className="absolute inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setShowStats(false)}>
          <div
            className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-sm p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <BarChart2 size={16} />
                글쓰기 통계
              </h3>
              <button onClick={() => setShowStats(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={16} />
              </button>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-violet-50 dark:bg-violet-900/20 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-violet-600 dark:text-violet-400">{stats.total_word_count.toLocaleString()}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">총 단어수</p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{stats.total_chapters}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">챕터수</p>
              </div>
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.branch_count}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">브랜치</p>
              </div>
            </div>

            {/* Branch breakdown */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">브랜치별</p>
              {stats.branches.map((b) => (
                <div key={b.branch_id} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-800 dark:text-gray-200">
                      {b.is_main ? '⭐ ' : ''}{b.branch_name}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400 text-xs">{b.word_count.toLocaleString()}단어 · {b.chapter_count}챕터</span>
                  </div>
                  {b.chapters.length > 0 && (
                    <div className="ml-2 space-y-0.5">
                      {b.chapters.map((ch) => (
                        <div key={ch.id} className="flex justify-between text-xs text-gray-500 dark:text-gray-500">
                          <span className="truncate max-w-[140px]">{ch.title}</span>
                          <span>{ch.word_count.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Export button */}
            <button
              onClick={() => { handleExport(); setShowStats(false); }}
              disabled={isExporting}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm transition disabled:opacity-40"
            >
              <Download size={14} />
              {isExporting ? '내보내는 중...' : 'TXT로 내보내기'}
            </button>
          </div>
        </div>
      )}

      {/* Tab bar */}
      <div className="flex border-b border-gray-200 dark:border-gray-700 shrink-0">
        <button
          onClick={() => switchTab('list')}
          className={`flex-1 py-2 text-xs font-medium transition ${
            activeTab === 'list'
              ? 'border-b-2 border-violet-500 text-violet-600 dark:text-violet-400'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          리스트
        </button>
        <button
          onClick={() => switchTab('graph')}
          className={`flex-1 py-2 text-xs font-medium transition ${
            activeTab === 'graph'
              ? 'border-b-2 border-violet-500 text-violet-600 dark:text-violet-400'
              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          그래프
        </button>
        <button
          onClick={() => switchTab('world')}
          className={`flex-1 py-2 text-xs font-medium transition ${
            activeTab === 'world'
              ? 'border-b-2 border-violet-500 text-violet-600 dark:text-violet-400'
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
                            className="flex-1 text-left px-2 py-1 text-xs text-gray-500 dark:text-gray-400 hover:text-violet-600 dark:hover:text-violet-400 flex items-center gap-1 transition"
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
