'use client';

import { useMemo } from 'react';
import { X } from 'lucide-react';
import { diffLines, Change } from 'diff';

interface DiffModalProps {
  isOpen: boolean;
  onClose: () => void;
  oldText: string;
  newText: string;
  oldLabel?: string;
  newLabel?: string;
}

function extractPlainText(contentJson: Record<string, any>): string {
  if (!contentJson || !contentJson.content) return '';
  const lines: string[] = [];
  const walk = (nodes: any[]) => {
    for (const node of nodes) {
      if (node.type === 'paragraph' || node.type === 'heading') {
        const texts: string[] = [];
        if (node.content) {
          for (const child of node.content) {
            if (child.text) texts.push(child.text);
          }
        }
        lines.push(texts.join(''));
      } else if (node.content) {
        walk(node.content);
      }
    }
  };
  walk(contentJson.content);
  return lines.join('\n');
}

export { extractPlainText };

export default function DiffModal({
  isOpen,
  onClose,
  oldText,
  newText,
  oldLabel = '스냅샷',
  newLabel = '현재',
}: DiffModalProps) {
  const changes: Change[] = useMemo(() => {
    return diffLines(oldText, newText, { ignoreWhitespace: false });
  }, [oldText, newText]);

  const added = changes.filter((c) => c.added).reduce((a, c) => a + (c.count ?? 0), 0);
  const removed = changes.filter((c) => c.removed).reduce((a, c) => a + (c.count ?? 0), 0);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">변경사항 비교</h2>
            <div className="flex items-center gap-2 text-sm">
              <span className="bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 px-2 py-0.5 rounded font-mono">
                +{added}줄
              </span>
              <span className="bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400 px-2 py-0.5 rounded font-mono">
                -{removed}줄
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Column Labels */}
        <div className="grid grid-cols-2 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <div className="px-4 py-2 text-xs font-medium text-gray-500 dark:text-gray-400 border-r border-gray-200 dark:border-gray-700">
            {oldLabel}
          </div>
          <div className="px-4 py-2 text-xs font-medium text-gray-500 dark:text-gray-400">
            {newLabel}
          </div>
        </div>

        {/* Diff Content */}
        <div className="flex-1 overflow-y-auto">
          {changes.length === 0 || (added === 0 && removed === 0) ? (
            <div className="flex items-center justify-center h-32 text-gray-400 dark:text-gray-500 text-sm">
              변경사항이 없습니다
            </div>
          ) : (
            <table className="w-full text-sm font-mono border-collapse">
              <tbody>
                {changes.map((change, idx) => {
                  const cleanLines = change.value.endsWith('\n')
                    ? change.value.slice(0, -1).split('\n')
                    : change.value.split('\n');

                  return cleanLines.map((line, lineIdx) => {
                    if (change.added) {
                      return (
                        <tr key={`${idx}-${lineIdx}`} className="bg-green-50 dark:bg-green-950/30">
                          <td className="w-1/2 px-4 py-0.5 border-r border-gray-200 dark:border-gray-700 text-gray-300 dark:text-gray-700 select-none" />
                          <td className="w-1/2 px-4 py-0.5 text-green-800 dark:text-green-300">
                            <span className="select-none text-green-400 mr-2">+</span>
                            {line}
                          </td>
                        </tr>
                      );
                    }
                    if (change.removed) {
                      return (
                        <tr key={`${idx}-${lineIdx}`} className="bg-red-50 dark:bg-red-950/30">
                          <td className="w-1/2 px-4 py-0.5 border-r border-gray-200 dark:border-gray-700 text-red-800 dark:text-red-300">
                            <span className="select-none text-red-400 mr-2">-</span>
                            {line}
                          </td>
                          <td className="w-1/2 px-4 py-0.5 text-gray-300 dark:text-gray-700 select-none" />
                        </tr>
                      );
                    }
                    return (
                      <tr key={`${idx}-${lineIdx}`} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                        <td className="w-1/2 px-4 py-0.5 border-r border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300">
                          <span className="select-none text-gray-300 dark:text-gray-600 mr-2"> </span>
                          {line}
                        </td>
                        <td className="w-1/2 px-4 py-0.5 text-gray-700 dark:text-gray-300">
                          <span className="select-none text-gray-300 dark:text-gray-600 mr-2"> </span>
                          {line}
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
