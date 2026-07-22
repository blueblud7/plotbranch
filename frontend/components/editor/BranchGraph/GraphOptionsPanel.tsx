'use client';

import React from 'react';
import { X } from 'lucide-react';
import { GraphOptions } from '@/lib/store/editorStore';

interface GraphOptionsPanelProps {
  options: GraphOptions;
  onChange: (partial: Partial<GraphOptions>) => void;
  onClose: () => void;
}

export default function GraphOptionsPanel({ options, onChange, onClose }: GraphOptionsPanelProps) {
  return (
    <div className="absolute top-10 right-2 z-20 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg p-3 w-56">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">그래프 옵션</h3>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        >
          <X size={14} />
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-gray-600 dark:text-gray-400 flex justify-between">
            <span>챕터 간격</span>
            <span>{options.nodeSpacingX}px</span>
          </label>
          <input
            type="range"
            min={40}
            max={160}
            step={8}
            value={options.nodeSpacingX}
            onChange={(e) => onChange({ nodeSpacingX: Number(e.target.value) })}
            className="w-full h-1 mt-1 accent-violet-500"
          />
        </div>

        <div>
          <label className="text-xs text-gray-600 dark:text-gray-400 flex justify-between">
            <span>레인 간격</span>
            <span>{options.laneSpacingY}px</span>
          </label>
          <input
            type="range"
            min={32}
            max={96}
            step={8}
            value={options.laneSpacingY}
            onChange={(e) => onChange({ laneSpacingY: Number(e.target.value) })}
            className="w-full h-1 mt-1 accent-violet-500"
          />
        </div>

        <div>
          <label className="text-xs text-gray-600 dark:text-gray-400 flex justify-between">
            <span>노드 크기</span>
            <span>{options.nodeRadius}px</span>
          </label>
          <input
            type="range"
            min={6}
            max={18}
            step={1}
            value={options.nodeRadius}
            onChange={(e) => onChange({ nodeRadius: Number(e.target.value) })}
            className="w-full h-1 mt-1 accent-violet-500"
          />
        </div>

        <div className="space-y-1.5 pt-1">
          <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={options.showChapterTitle}
              onChange={(e) => onChange({ showChapterTitle: e.target.checked })}
              className="rounded"
            />
            챕터 제목 표시
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={options.showWordCount}
              onChange={(e) => onChange({ showWordCount: e.target.checked })}
              className="rounded"
            />
            글자 수 툴팁
          </label>
        </div>

        <div>
          <label className="text-xs text-gray-600 dark:text-gray-400 block mb-1.5">
            색상 팔레트
          </label>
          <div className="flex gap-1">
            {(['blue', 'rainbow', 'mono'] as const).map((scheme) => (
              <button
                key={scheme}
                onClick={() => onChange({ colorScheme: scheme })}
                className={`flex-1 py-1 text-xs rounded border transition ${
                  options.colorScheme === scheme
                    ? 'bg-violet-100 dark:bg-violet-900/40 border-violet-400 text-violet-700 dark:text-violet-300'
                    : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
              >
                {scheme === 'blue' ? '블루' : scheme === 'rainbow' ? '무지개' : '단색'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
