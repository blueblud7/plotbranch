'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';

interface MentionItem {
  id: string;
  name: string;
  aliases?: string;
  role?: string;
}

interface MentionListProps {
  items: MentionItem[];
  command: (item: { id: string; label: string }) => void;
}

export interface MentionListHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

const MentionList = forwardRef<MentionListHandle, MentionListProps>(({ items, command }, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items]);

  const selectItem = (index: number) => {
    const item = items[index];
    if (item) {
      command({ id: item.id, label: item.name });
    }
  };

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }: { event: KeyboardEvent }) => {
      if (event.key === 'ArrowUp') {
        setSelectedIndex((i) => (i + items.length - 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowDown') {
        setSelectedIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === 'Enter') {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-2 px-3 text-sm text-gray-400">
        캐릭터 없음
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden z-50 min-w-[160px] max-w-[240px]">
      {items.map((item, index) => (
        <button
          key={item.id}
          className={`w-full flex flex-col items-start px-3 py-2 text-sm transition ${
            index === selectedIndex
              ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300'
              : 'text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50'
          }`}
          onClick={() => selectItem(index)}
        >
          <span className="font-medium">{item.name}</span>
          {item.role && (
            <span className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-full">
              {item.role}
            </span>
          )}
        </button>
      ))}
    </div>
  );
});

MentionList.displayName = 'MentionList';

export default MentionList;
