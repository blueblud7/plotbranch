import React from 'react';
import { NodeData } from './useGraphLayout';

interface GraphNodeProps {
  node: NodeData;
  isActive: boolean;
  color: string;
  radius: number;
  showTitle: boolean;
  showWordCount: boolean;
  onClick: (chapterId: string) => void;
  onContextMenu: (e: React.MouseEvent, chapterId: string, branchId: string) => void;
}

export default function GraphNode({
  node,
  isActive,
  color,
  radius,
  showTitle,
  showWordCount,
  onClick,
  onContextMenu,
}: GraphNodeProps) {
  const fillColor = isActive ? 'var(--graph-node-active)' : color;

  return (
    <g
      onClick={() => onClick(node.chapterId)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu(e, node.chapterId, node.branchId);
      }}
      style={{ cursor: 'pointer' }}
    >
      {isActive && (
        <circle
          cx={node.cx}
          cy={node.cy}
          r={radius + 4}
          fill="none"
          stroke={fillColor}
          strokeWidth={2}
          opacity={0.4}
        />
      )}
      <circle
        cx={node.cx}
        cy={node.cy}
        r={radius}
        fill={fillColor}
        stroke="var(--graph-bg)"
        strokeWidth={2}
      />
      {showTitle && (
        <text
          x={node.cx}
          y={node.cy + radius + 14}
          textAnchor="middle"
          fontSize={10}
          fill="var(--graph-text)"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          {node.title.length > 10 ? node.title.slice(0, 10) + '…' : node.title}
        </text>
      )}
      {showWordCount && node.wordCount !== undefined && (
        <title>{`${node.title}\n${node.wordCount.toLocaleString()} 글자`}</title>
      )}
    </g>
  );
}
