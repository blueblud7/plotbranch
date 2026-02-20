'use client';

import React, { useEffect, useRef } from 'react';

interface ContextMenuProps {
  x: number;
  y: number;
  chapterId: string;
  branchId: string;
  onCreateBranch: (branchId: string) => void;
  onCreateChapter: (branchId: string) => void;
  onClose: () => void;
}

export default function ContextMenu({
  x,
  y,
  chapterId: _chapterId,
  branchId,
  onCreateBranch,
  onCreateChapter,
  onClose,
}: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  return (
    <div
      ref={ref}
      style={{ position: 'fixed', top: y, left: x, zIndex: 50 }}
      className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg py-1 min-w-[180px]"
    >
      <button
        onClick={() => {
          onCreateBranch(branchId);
          onClose();
        }}
        className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
      >
        ⑂ 여기서 브랜치 만들기
      </button>
      <button
        onClick={() => {
          onCreateChapter(branchId);
          onClose();
        }}
        className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
      >
        + 챕터 추가
      </button>
    </div>
  );
}
