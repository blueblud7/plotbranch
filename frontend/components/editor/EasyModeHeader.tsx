'use client';

import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, ArrowLeft, Wrench, Smartphone, Timer } from 'lucide-react';
import { useEditorStore } from '@/lib/store/editorStore';

interface EasyModeHeaderProps {
  projectTitle: string;
  chapters: { id: string; title: string }[];
  currentChapterId?: string;
  onSelectChapter: (chapterId: string) => void;
  onCreateNextChapter: () => void;
  onPreview?: () => void;
}

export default function EasyModeHeader({
  projectTitle,
  chapters,
  currentChapterId,
  onSelectChapter,
  onCreateNextChapter,
  onPreview,
}: EasyModeHeaderProps) {
  const router = useRouter();
  const { setMode, showFocusTimer, toggleFocusTimer } = useEditorStore();

  const currentIndex = chapters.findIndex((c) => c.id === currentChapterId);
  const currentChapter = currentIndex >= 0 ? chapters[currentIndex] : null;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < chapters.length - 1;

  const goPrev = () => {
    if (hasPrev) onSelectChapter(chapters[currentIndex - 1].id);
  };

  const goNext = () => {
    if (hasNext) {
      onSelectChapter(chapters[currentIndex + 1].id);
    } else {
      onCreateNextChapter();
    }
  };

  return (
    <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 h-12 flex items-center px-4 gap-3 shrink-0">
      {/* Back */}
      <button
        onClick={() => router.push('/dashboard')}
        className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition"
      >
        <ArrowLeft size={16} />
        <span className="hidden sm:inline">대시보드</span>
      </button>

      <div className="w-px h-5 bg-gray-200 dark:bg-gray-700" />

      {/* Title */}
      <span className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate max-w-[200px]">
        {projectTitle}
      </span>

      <div className="w-px h-5 bg-gray-200 dark:bg-gray-700" />

      {/* Chapter nav */}
      <div className="flex items-center gap-1">
        <button
          onClick={goPrev}
          disabled={!hasPrev}
          className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-30 transition"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="text-sm text-gray-700 dark:text-gray-300 min-w-[40px] text-center">
          {currentChapter?.title || '—'}
        </span>
        <button
          onClick={goNext}
          className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition"
          title={hasNext ? '다음 챕터' : '새 챕터 생성'}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="flex-1" />

      {/* Timer */}
      <button
        onClick={toggleFocusTimer}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg transition ${
          showFocusTimer
            ? 'bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400'
            : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
        }`}
        title="집중 타이머"
      >
        <Timer size={13} />
      </button>

      {/* Preview */}
      {onPreview && (
        <button
          onClick={onPreview}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
          title="플랫폼 미리보기"
        >
          <Smartphone size={13} />
          <span className="hidden sm:inline">미리보기</span>
        </button>
      )}

      {/* Switch to expert */}
      <button
        onClick={() => setMode('expert')}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
      >
        <Wrench size={13} />
        전문가 모드
      </button>
    </header>
  );
}
