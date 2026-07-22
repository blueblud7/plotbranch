'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Settings } from 'lucide-react';
import { chaptersApi, branchesApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { useEditorStore } from '@/lib/store/editorStore';
import { useGraphLayout, GraphBranch, MARGIN_TOP } from './useGraphLayout';
import GraphNode from './GraphNode';
import GraphEdge from './GraphEdge';
import GraphOptionsPanel from './GraphOptionsPanel';
import ContextMenu from './ContextMenu';

const BRANCH_COLORS: Record<string, string[]> = {
  blue: ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'],
  rainbow: ['#7c3aed', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#ec4899', '#06b6d4'],
  mono: ['#6b7280'],
};

interface BranchGraphProps {
  projectId: string;
  branches: any[];
  currentChapterId?: string;
  onSelectChapter: (chapterId: string) => void;
  onBranchesChange: (branches: any[]) => void;
}

export default function BranchGraph({
  projectId,
  branches,
  currentChapterId,
  onSelectChapter,
  onBranchesChange,
}: BranchGraphProps) {
  const { graphOptions, setGraphOptions } = useEditorStore();
  const [graphBranches, setGraphBranches] = useState<GraphBranch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOptions, setShowOptions] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    chapterId: string;
    branchId: string;
  } | null>(null);

  // Load chapters for all branches in parallel
  useEffect(() => {
    if (branches.length === 0) {
      setGraphBranches([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all(
      branches.map((branch) =>
        chaptersApi.listBranchChapters(branch.id).then((res) => ({
          id: branch.id,
          name: branch.name,
          is_main: branch.is_main,
          parent_branch_id: branch.parent_branch_id ?? null,
          created_at: branch.created_at ?? new Date().toISOString(),
          chapters: (res.data as any[]).map((ch) => ({
            id: ch.id,
            title: ch.title,
            order_index: ch.order_index ?? 0,
            created_at: ch.created_at ?? new Date().toISOString(),
            word_count: ch.word_count,
          })),
        }))
      )
    )
      .then((results) => setGraphBranches(results))
      .catch(() => toast.error('그래프 데이터 로딩 실패'))
      .finally(() => setLoading(false));
  }, [branches, refreshKey]);

  const { nodes, edges, svgWidth, svgHeight, laneMap } = useGraphLayout(
    graphBranches,
    graphOptions.nodeSpacingX,
    graphOptions.laneSpacingY,
    graphOptions.nodeRadius
  );

  const getBranchColor = useCallback(
    (lane: number) => {
      if (graphOptions.colorScheme === 'mono') return 'var(--graph-line)';
      const palette = BRANCH_COLORS[graphOptions.colorScheme] ?? BRANCH_COLORS.blue;
      return palette[lane % palette.length];
    },
    [graphOptions.colorScheme]
  );

  const handleCreateBranch = async (parentBranchId: string) => {
    const name = prompt('새 브랜치 이름을 입력하세요:');
    if (!name) return;
    try {
      await branchesApi.createBranch({
        project_id: projectId,
        name,
        parent_branch_id: parentBranchId,
        is_main: false,
      });
      toast.success('브랜치가 생성되었습니다');
      const response = await branchesApi.listProjectBranches(projectId);
      onBranchesChange(response.data);
    } catch {
      toast.error('브랜치 생성 실패');
    }
  };

  const handleCreateChapter = async (branchId: string) => {
    const title = prompt('챕터 제목을 입력하세요:');
    if (!title) return;
    try {
      await chaptersApi.createChapter({ branch_id: branchId, title });
      toast.success('챕터가 생성되었습니다');
      setRefreshKey((k) => k + 1);
    } catch {
      toast.error('챕터 생성 실패');
    }
  };

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, chapterId: string, branchId: string) => {
      setContextMenu({ x: e.clientX, y: e.clientY, chapterId, branchId });
    },
    []
  );

  return (
    <div className="relative flex flex-col h-full" style={{ background: 'var(--graph-bg)' }}>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700">
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {graphBranches.length}개 브랜치 · {nodes.length}개 챕터
        </span>
        <button
          onClick={() => setShowOptions((v) => !v)}
          className={`p-1 rounded transition ${
            showOptions
              ? 'text-violet-500 bg-violet-50 dark:bg-violet-900/30'
              : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
          title="그래프 옵션"
        >
          <Settings size={14} />
        </button>
      </div>

      {/* Options panel */}
      {showOptions && (
        <GraphOptionsPanel
          options={graphOptions}
          onChange={(partial) => setGraphOptions({ ...graphOptions, ...partial })}
          onClose={() => setShowOptions(false)}
        />
      )}

      {/* SVG canvas */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-full min-h-[120px]">
            <div className="flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="w-2 h-2 rounded-full bg-violet-400 animate-bounce"
                  style={{ animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </div>
          </div>
        ) : nodes.length === 0 ? (
          <div className="flex items-center justify-center h-full min-h-[120px]">
            <p className="text-sm text-gray-400 dark:text-gray-500">챕터가 없습니다</p>
          </div>
        ) : (
          <svg
            width={svgWidth}
            height={svgHeight}
            style={{ minWidth: '100%', display: 'block' }}
          >
            {/* Branch lane labels */}
            {graphBranches.map((branch) => {
              const lane = laneMap.get(branch.id) ?? 0;
              const color = getBranchColor(lane);
              return (
                <text
                  key={branch.id}
                  x={8}
                  y={MARGIN_TOP + lane * graphOptions.laneSpacingY + 4}
                  fontSize={11}
                  fontWeight={branch.is_main ? 600 : 400}
                  fill={color}
                  style={{ userSelect: 'none' }}
                >
                  {branch.name.length > 12 ? branch.name.slice(0, 12) + '…' : branch.name}
                </text>
              );
            })}

            {/* Edges (rendered before nodes so nodes appear on top) */}
            {edges.map((edge) => {
              const lane = laneMap.get(edge.branchId) ?? 0;
              const color = getBranchColor(lane);
              return <GraphEdge key={edge.id} edge={edge} color={color} />;
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const lane = laneMap.get(node.branchId) ?? 0;
              const color = getBranchColor(lane);
              return (
                <GraphNode
                  key={node.id}
                  node={node}
                  isActive={node.chapterId === currentChapterId}
                  color={color}
                  radius={graphOptions.nodeRadius}
                  showTitle={graphOptions.showChapterTitle}
                  showWordCount={graphOptions.showWordCount}
                  onClick={onSelectChapter}
                  onContextMenu={handleContextMenu}
                />
              );
            })}
          </svg>
        )}
      </div>

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          chapterId={contextMenu.chapterId}
          branchId={contextMenu.branchId}
          onCreateBranch={handleCreateBranch}
          onCreateChapter={handleCreateChapter}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}
