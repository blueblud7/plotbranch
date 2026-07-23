'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { FileText, User, Globe, GitBranch, Search, X } from 'lucide-react';
import { searchApi } from '@/lib/api-client';

interface SearchResultItem {
  id: string;
  type: 'chapter' | 'character' | 'world_rule' | 'branch';
  title: string;
  preview?: string;
  metadata: Record<string, any>;
}

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  onSelectChapter: (chapterId: string, branchId: string) => void;
  onSelectCharacter: () => void;
  onSelectWorldRule: () => void;
}

const TYPE_ICONS = {
  chapter: FileText,
  character: User,
  world_rule: Globe,
  branch: GitBranch,
};

const TYPE_LABELS = {
  chapter: '챕터',
  character: '캐릭터',
  world_rule: '세계관',
  branch: '브랜치',
};

function highlightText(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <strong key={i} className="font-bold text-accent-600 dark:text-accent-400">
            {part}
          </strong>
        ) : (
          part
        )
      )}
    </>
  );
}

export default function SearchModal({
  isOpen,
  onClose,
  projectId,
  onSelectChapter,
  onSelectCharacter,
  onSelectWorldRule,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setResults([]);
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Debounced search
  const doSearch = useCallback(
    (q: string) => {
      if (q.trim().length < 2) {
        setResults([]);
        return;
      }
      setIsLoading(true);
      searchApi
        .search(projectId, q.trim())
        .then((res) => {
          setResults(res.data.results || []);
          setActiveIndex(0);
        })
        .catch(() => setResults([]))
        .finally(() => setIsLoading(false));
    },
    [projectId]
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(query), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, doSearch]);

  const handleSelect = (item: SearchResultItem) => {
    if (item.type === 'chapter') {
      onSelectChapter(item.id, item.metadata.branch_id);
    } else if (item.type === 'character') {
      onSelectCharacter();
    } else if (item.type === 'world_rule') {
      onSelectWorldRule();
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[activeIndex]) handleSelect(results[activeIndex]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center z-50 pt-[15vh]"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-xl mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <Search size={18} className="text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="챕터, 캐릭터, 세계관, 브랜치 검색..."
            className="flex-1 bg-transparent text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 outline-none text-base"
          />
          {isLoading && (
            <span className="text-xs text-gray-400 shrink-0">검색 중...</span>
          )}
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 shrink-0">
            <X size={16} />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto">
          {query.trim().length >= 2 && results.length === 0 && !isLoading && (
            <div className="px-4 py-8 text-center text-gray-400 dark:text-gray-500 text-sm">
              검색 결과가 없습니다
            </div>
          )}

          {query.trim().length < 2 && (
            <div className="px-4 py-8 text-center text-gray-400 dark:text-gray-500 text-sm">
              2자 이상 입력하여 검색하세요
            </div>
          )}

          {results.map((item, idx) => {
            const Icon = TYPE_ICONS[item.type];
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                className={`w-full flex items-start gap-3 px-4 py-3 text-left transition ${
                  isActive
                    ? 'bg-accent-50 dark:bg-accent-900/30'
                    : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
                }`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(item)}
              >
                <Icon
                  size={16}
                  className={`mt-0.5 shrink-0 ${
                    isActive ? 'text-accent-500' : 'text-gray-400 dark:text-gray-500'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                      {highlightText(item.title, query.trim())}
                    </span>
                    <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0">
                      {TYPE_LABELS[item.type]}
                    </span>
                  </div>
                  {item.preview && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">
                      {highlightText(item.preview, query.trim())}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer hint */}
        {results.length > 0 && (
          <div className="px-4 py-2 border-t border-gray-100 dark:border-gray-700 flex gap-4 text-xs text-gray-400">
            <span>↑↓ 이동</span>
            <span>Enter 선택</span>
            <span>Esc 닫기</span>
          </div>
        )}
      </div>
    </div>
  );
}
