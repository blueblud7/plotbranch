import React from 'react';
import { EdgeData } from './useGraphLayout';

interface GraphEdgeProps {
  edge: EdgeData;
  color: string;
}

export default function GraphEdge({ edge, color }: GraphEdgeProps) {
  if (edge.isFork) {
    const dx = edge.endX - edge.startX;
    const cp1x = edge.startX + dx * 0.6;
    const cp1y = edge.startY;
    const cp2x = edge.endX - dx * 0.4;
    const cp2y = edge.endY;
    const d = `M ${edge.startX} ${edge.startY} C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${edge.endX} ${edge.endY}`;

    return (
      <path
        d={d}
        fill="none"
        stroke="var(--graph-fork)"
        strokeWidth={1.5}
        strokeDasharray="4 2"
        opacity={0.8}
      />
    );
  }

  return (
    <line
      x1={edge.startX}
      y1={edge.startY}
      x2={edge.endX}
      y2={edge.endY}
      stroke={color}
      strokeWidth={2}
      opacity={0.7}
    />
  );
}
