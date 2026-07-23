'use client';

import { Loader2, PlusCircle, RotateCcw, X } from 'lucide-react';

interface EasyModePreviewProps {
  preview: string;
  isStreaming: boolean;
  onInsert: () => void;
  onRegenerate: () => void;
  onClose: () => void;
}

export default function EasyModePreview({
  preview,
  isStreaming,
  onInsert,
  onRegenerate,
  onClose,
}: EasyModePreviewProps) {
  if (!preview && !isStreaming) return null;

  return (
    <div className="absolute bottom-full left-0 right-0 mb-2 mx-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl overflow-hidden animate-in slide-in-from-bottom-2 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          {isStreaming && <Loader2 size={12} className="animate-spin" />}
          {isStreaming ? 'AI 작성 중...' : '미리보기'}
        </div>
        <button onClick={onClose} className="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition">
          <X size={14} />
        </button>
      </div>

      {/* Content */}
      <div className="px-4 py-3 text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto">
        {preview}
        {isStreaming && <span className="inline-block w-1.5 h-4 bg-accent-500 ml-0.5 animate-pulse rounded-sm" />}
      </div>

      {/* Actions */}
      {!isStreaming && preview && (
        <div className="flex gap-2 px-4 py-2 border-t border-gray-100 dark:border-gray-800">
          <button
            onClick={onInsert}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-accent-600 hover:bg-accent-700 text-white text-xs font-semibold rounded-lg transition"
          >
            <PlusCircle size={13} />
            삽입
          </button>
          <button
            onClick={onRegenerate}
            className="px-3 py-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
            title="다시 생성"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
