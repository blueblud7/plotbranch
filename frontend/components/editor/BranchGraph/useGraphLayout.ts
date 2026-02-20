import { useMemo } from 'react';

export interface GraphChapter {
  id: string;
  title: string;
  order_index: number;
  created_at: string;
  word_count?: number;
}

export interface GraphBranch {
  id: string;
  name: string;
  is_main: boolean;
  parent_branch_id: string | null;
  created_at: string;
  chapters: GraphChapter[];
}

export interface NodeData {
  id: string;
  chapterId: string;
  branchId: string;
  title: string;
  cx: number;
  cy: number;
  lane: number;
  wordCount?: number;
}

export interface EdgeData {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  isFork: boolean;
  branchId: string;
}

export interface LayoutResult {
  nodes: NodeData[];
  edges: EdgeData[];
  svgWidth: number;
  svgHeight: number;
  laneMap: Map<string, number>;
}

export const MARGIN_LEFT = 120;
export const MARGIN_TOP = 40;

function computeGlobalStartIdx(
  branch: GraphBranch,
  allBranches: GraphBranch[],
  cache: Map<string, number>
): number {
  if (cache.has(branch.id)) return cache.get(branch.id)!;
  if (!branch.parent_branch_id) {
    cache.set(branch.id, 0);
    return 0;
  }
  const parent = allBranches.find((b) => b.id === branch.parent_branch_id);
  if (!parent || parent.chapters.length === 0) {
    cache.set(branch.id, 0);
    return 0;
  }
  const sortedParentChapters = [...parent.chapters].sort((a, b) => a.order_index - b.order_index);
  const branchTime = new Date(branch.created_at).getTime();
  let forkIdx = 0;
  for (let i = 0; i < sortedParentChapters.length; i++) {
    if (new Date(sortedParentChapters[i].created_at).getTime() <= branchTime) {
      forkIdx = i;
    }
  }
  const parentStart = computeGlobalStartIdx(parent, allBranches, cache);
  const result = parentStart + forkIdx + 1;
  cache.set(branch.id, result);
  return result;
}

export function useGraphLayout(
  branches: GraphBranch[],
  nodeSpacingX: number,
  laneSpacingY: number,
  nodeRadius: number
): LayoutResult {
  return useMemo(() => {
    if (branches.length === 0) {
      return { nodes: [], edges: [], svgWidth: 400, svgHeight: 200, laneMap: new Map() };
    }

    // 1. Lane assignment via BFS (main branch = lane 0)
    const laneMap = new Map<string, number>();
    const mainBranch = branches.find((b) => b.is_main) ?? branches[0];
    laneMap.set(mainBranch.id, 0);

    const childMap = new Map<string, string[]>();
    for (const branch of branches) {
      if (branch.parent_branch_id) {
        const arr = childMap.get(branch.parent_branch_id) ?? [];
        arr.push(branch.id);
        childMap.set(branch.parent_branch_id, arr);
      }
    }

    const queue = [mainBranch.id];
    let nextLane = 1;
    while (queue.length > 0) {
      const pid = queue.shift()!;
      const children = (childMap.get(pid) ?? []).slice().sort((a, b) => {
        const bA = branches.find((br) => br.id === a);
        const bB = branches.find((br) => br.id === b);
        if (!bA || !bB) return 0;
        return new Date(bA.created_at).getTime() - new Date(bB.created_at).getTime();
      });
      for (const cid of children) {
        if (!laneMap.has(cid)) {
          laneMap.set(cid, nextLane++);
          queue.push(cid);
        }
      }
    }
    for (const branch of branches) {
      if (!laneMap.has(branch.id)) laneMap.set(branch.id, nextLane++);
    }

    // 2. Global start indices (fork-point based)
    const startCache = new Map<string, number>();
    for (const branch of branches) {
      computeGlobalStartIdx(branch, branches, startCache);
    }

    // 3. Build nodes
    const nodes: NodeData[] = [];
    const nodeByChapterId = new Map<string, NodeData>();

    for (const branch of branches) {
      const lane = laneMap.get(branch.id) ?? 0;
      const globalStart = startCache.get(branch.id) ?? 0;
      const cy = MARGIN_TOP + lane * laneSpacingY;
      const sortedChapters = [...branch.chapters].sort((a, b) => a.order_index - b.order_index);

      for (let i = 0; i < sortedChapters.length; i++) {
        const chapter = sortedChapters[i];
        const cx = MARGIN_LEFT + (globalStart + i) * nodeSpacingX;
        const node: NodeData = {
          id: `node-${branch.id}-${chapter.id}`,
          chapterId: chapter.id,
          branchId: branch.id,
          title: chapter.title,
          cx,
          cy,
          lane,
          wordCount: chapter.word_count,
        };
        nodes.push(node);
        nodeByChapterId.set(chapter.id, node);
      }
    }

    // 4. Build edges
    const edges: EdgeData[] = [];

    for (const branch of branches) {
      const branchNodes = nodes
        .filter((n) => n.branchId === branch.id)
        .sort((a, b) => a.cx - b.cx);

      // Sequential edges within branch
      for (let i = 0; i < branchNodes.length - 1; i++) {
        const from = branchNodes[i];
        const to = branchNodes[i + 1];
        edges.push({
          id: `seq-${from.id}-${to.id}`,
          startX: from.cx + nodeRadius,
          startY: from.cy,
          endX: to.cx - nodeRadius,
          endY: to.cy,
          isFork: false,
          branchId: branch.id,
        });
      }

      // Fork edge: parent fork chapter → first child node
      if (branch.parent_branch_id) {
        const parent = branches.find((b) => b.id === branch.parent_branch_id);
        if (parent && parent.chapters.length > 0 && branchNodes.length > 0) {
          const sortedParentChapters = [...parent.chapters].sort(
            (a, b) => a.order_index - b.order_index
          );
          const branchTime = new Date(branch.created_at).getTime();
          let forkIdx = 0;
          for (let i = 0; i < sortedParentChapters.length; i++) {
            if (new Date(sortedParentChapters[i].created_at).getTime() <= branchTime) {
              forkIdx = i;
            }
          }
          const forkNode = nodeByChapterId.get(sortedParentChapters[forkIdx].id);
          const firstChildNode = branchNodes[0];
          if (forkNode && firstChildNode) {
            edges.push({
              id: `fork-${branch.id}`,
              startX: forkNode.cx + nodeRadius,
              startY: forkNode.cy,
              endX: firstChildNode.cx - nodeRadius,
              endY: firstChildNode.cy,
              isFork: true,
              branchId: branch.id,
            });
          }
        }
      }
    }

    // 5. SVG dimensions
    const maxX =
      nodes.length > 0 ? Math.max(...nodes.map((n) => n.cx)) + nodeRadius + 60 : 400;
    const maxY =
      nodes.length > 0 ? Math.max(...nodes.map((n) => n.cy)) + nodeRadius + 50 : 200;

    return {
      nodes,
      edges,
      svgWidth: Math.max(maxX, 400),
      svgHeight: Math.max(maxY, 200),
      laneMap,
    };
  }, [branches, nodeSpacingX, laneSpacingY, nodeRadius]);
}
