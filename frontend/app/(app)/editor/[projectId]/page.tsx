'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { projectsApi, chaptersApi, branchesApi } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store/authStore';
import { useEditorStore } from '@/lib/store/editorStore';
import Editor from '@/components/editor/Editor';
import BranchPanel from '@/components/editor/BranchPanel';
import AISidebar from '@/components/editor/AISidebar';
import SearchModal from '@/components/editor/SearchModal';
import EasyModeHeader from '@/components/editor/EasyModeHeader';
import EasyModeFloatingBar, { type EasyModeFloatingBarHandle } from '@/components/editor/EasyModeFloatingBar';
import EasyModeSuggestion from '@/components/editor/EasyModeSuggestion';
import EasyModeOnboarding from '@/components/editor/EasyModeOnboarding';
import WebNovelPreviewModal from '@/components/editor/WebNovelPreviewModal';
import SplitViewPanel from '@/components/editor/SplitViewPanel';
import { toast } from 'sonner';
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Maximize,
  Minimize,
  Moon,
  Sun,
  Type,
  Search,
  Smartphone,
  AlignCenter,
  Timer,
  Columns,
} from 'lucide-react';

interface Project {
  id: string;
  title: string;
  genre?: string;
  status: string;
}

interface Chapter {
  id: string;
  title: string;
  content_json: Record<string, any>;
  word_count: number;
  scene_meta?: Record<string, any> | null;
}

interface Branch {
  id: string;
  name: string;
  is_main: boolean;
  chapter_count: number;
  word_count: number;
}

export default function EditorPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId as string;
  const { isAuthenticated, user, token } = useAuthStore();
  const {
    leftPanelOpen,
    rightPanelOpen,
    focusMode,
    darkMode,
    fontFamily,
    charGoal,
    mode,
    typewriterMode,
    showFocusTimer,
    splitView,
    toggleLeftPanel,
    toggleRightPanel,
    toggleFocusMode,
    setFocusMode,
    toggleDarkMode,
    setFontFamily,
    toggleTypewriterMode,
    toggleFocusTimer,
    toggleSplitView,
  } = useEditorStore();
  const [mounted, setMounted] = useState(false);

  const [project, setProject] = useState<Project | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [currentBranch, setCurrentBranch] = useState<Branch | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [leftPanelWidth, setLeftPanelWidth] = useState(256);
  const [selectedText, setSelectedText] = useState('');
  const [polishTrigger, setPolishTrigger] = useState<{ text: string; action: string; id: number } | null>(null);
  const [insertTrigger, setInsertTrigger] = useState<{ content: string; id: number } | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [easyCharCount, setEasyCharCount] = useState(0);
  const floatingBarRef = useRef<EasyModeFloatingBarHandle>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const isEasy = mode === 'easy';

  // 반응형: 좁은 화면 감지 (< lg)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // 모바일 진입 시 사이드 패널을 닫아 본문이 전체 폭을 쓰도록
  useEffect(() => {
    if (isMobile) {
      if (leftPanelOpen) toggleLeftPanel();
      if (rightPanelOpen) toggleRightPanel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  // Hydration fix: Only render after mounting
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    if (!isAuthenticated || !user || !token) {
      router.push('/login');
      return;
    }

    loadProject();
  }, [mounted, isAuthenticated, projectId, router, user, token]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+K / Ctrl+K: Open search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        return;
      }
      // Ctrl+Shift+F: Toggle focus mode (expert only)
      if (!isEasy && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
        e.preventDefault();
        toggleFocusMode();
      }
      // Escape: Exit focus mode
      if (e.key === 'Escape' && focusMode) {
        setFocusMode(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusMode, toggleFocusMode, setFocusMode, isEasy]);

  const loadProject = async () => {
    try {
      const projectResponse = await projectsApi.getProject(projectId);
      setProject(projectResponse.data);

      const branchesResponse = await branchesApi.listProjectBranches(projectId);
      setBranches(branchesResponse.data);

      if (branchesResponse.data.length > 0) {
        const firstBranch = branchesResponse.data[0];
        setCurrentBranch(firstBranch);
        const chaptersResponse = await chaptersApi.listBranchChapters(firstBranch.id);
        setChapters(chaptersResponse.data);

        // Easy mode: auto-select first chapter
        if (chaptersResponse.data.length > 0) {
          const firstChapter = chaptersResponse.data[0];
          const chapterDetail = await chaptersApi.getChapter(firstChapter.id);
          setCurrentChapter(chapterDetail.data);
        }
      }
    } catch (error) {
      console.error('Error loading project:', error);
      toast.error('프로젝트를 불러올 수 없습니다');
      router.push('/dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectBranch = async (branchId: string) => {
    const branch = branches.find((b) => b.id === branchId);
    if (!branch) return;

    setCurrentBranch(branch);

    try {
      const response = await chaptersApi.listBranchChapters(branchId);
      setChapters(response.data);

      if (response.data.length > 0) {
        const firstChapter = response.data[0];
        const chapterDetail = await chaptersApi.getChapter(firstChapter.id);
        setCurrentChapter(chapterDetail.data);
      } else {
        setCurrentChapter(null);
      }
    } catch {
      toast.error('챕터를 불러올 수 없습니다');
    }
  };

  const handleSelectChapter = async (chapterId: string) => {
    try {
      const response = await chaptersApi.getChapter(chapterId);
      setCurrentChapter(response.data);
    } catch {
      toast.error('챕터를 불러올 수 없습니다');
    }
  };

  const handleSaveChapter = async (content: Record<string, any>) => {
    if (!currentChapter) return;

    try {
      await chaptersApi.updateChapter(currentChapter.id, {
        content_json: content,
      });
      setCurrentChapter((prev) => (prev ? { ...prev, content_json: content } : null));
      toast.success('저장되었습니다');
    } catch {
      toast.error('저장 실패');
    }
  };

  const handleChapterRestore = async () => {
    if (!currentChapter) return;

    try {
      const response = await chaptersApi.getChapter(currentChapter.id);
      setCurrentChapter(response.data);
      toast.success('스냅샷이 복원되었습니다');
    } catch {
      toast.error('챕터 데이터 갱신 실패');
    }
  };

  const handleSearchSelectChapter = async (chapterId: string, branchId: string) => {
    if (!currentBranch || currentBranch.id !== branchId) {
      await handleSelectBranch(branchId);
    }
    await handleSelectChapter(chapterId);
  };

  const handleSearchSelectSettings = () => {
    if (!rightPanelOpen) {
      toggleRightPanel();
    }
  };

  const handlePolishRequest = (text: string, action: string) => {
    if (!rightPanelOpen) {
      toggleRightPanel();
    }
    setPolishTrigger({ text, action, id: Date.now() });
  };

  const handleInsertFromEasy = useCallback((text: string) => {
    setInsertTrigger({ content: text, id: Date.now() });
  }, []);

  // Easy mode: create next chapter
  const handleCreateNextChapter = async () => {
    if (!currentBranch) return;
    const nextNum = chapters.length + 1;
    try {
      const res = await chaptersApi.createChapter({
        branch_id: currentBranch.id,
        title: `${nextNum}화`,
      });
      const newChapter = res.data;
      // Refresh chapters list
      const chaptersRes = await chaptersApi.listBranchChapters(currentBranch.id);
      setChapters(chaptersRes.data);
      // Select the new chapter
      const detail = await chaptersApi.getChapter(newChapter.id);
      setCurrentChapter(detail.data);
      toast.success(`${nextNum}화가 생성되었습니다`);
    } catch {
      toast.error('챕터 생성 실패');
    }
  };

  const handleSuggestionAction = useCallback((message: string, action?: string) => {
    floatingBarRef.current?.triggerAction(message, action);
  }, []);

  const getChapterPlainText = (contentJson: Record<string, any>): string => {
    if (!contentJson || !contentJson.content) return '';

    let text = '';
    contentJson.content.forEach((node: any) => {
      if (node.type === 'paragraph' || node.type === 'heading') {
        if (node.content) {
          node.content.forEach((content: any) => {
            if (content.text) text += content.text + ' ';
          });
        }
      }
      text += '\n';
    });
    return text.trim();
  };

  if (!mounted) {
    return null;
  }

  if (!isAuthenticated) {
    return <div className="flex items-center justify-center min-h-screen dark:bg-gray-900 dark:text-gray-100">로딩 중...</div>;
  }

  const chapterPlainText = currentChapter ? getChapterPlainText(currentChapter.content_json) : '';
  const isChapterEmpty = !chapterPlainText.trim();

  // ── Easy Mode Layout ──────────────────────────────────────────────────────
  if (isEasy) {
    return (
      <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-950">
        {/* Simple header */}
        <EasyModeHeader
          projectTitle={project?.title || ''}
          chapters={chapters.map((c) => ({ id: c.id, title: c.title }))}
          currentChapterId={currentChapter?.id}
          onSelectChapter={handleSelectChapter}
          onCreateNextChapter={handleCreateNextChapter}
          onPreview={() => setIsPreviewOpen(true)}
        />

        {/* Editor (full width) */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          <Editor
            chapter={currentChapter}
            onSave={handleSaveChapter}
            isLoading={isLoading}
            projectId={projectId}
            onSelectionChange={setSelectedText}
            onPolishRequest={handlePolishRequest}
            insertTrigger={insertTrigger}
            onCharCountChange={setEasyCharCount}
          />

          {/* Smart suggestion */}
          <EasyModeSuggestion
            charCount={easyCharCount}
            charGoal={charGoal}
            isChapterEmpty={isChapterEmpty}
            onAction={handleSuggestionAction}
          />
        </div>

        {/* Floating action bar */}
        <EasyModeFloatingBar
          ref={floatingBarRef}
          projectId={projectId}
          chapterId={currentChapter?.id}
          chapterContent={chapterPlainText}
          charCount={easyCharCount}
          charGoal={charGoal}
          onInsert={handleInsertFromEasy}
          onNextChapter={handleCreateNextChapter}
        />

        {/* Onboarding overlay */}
        <EasyModeOnboarding />

        {/* Search Modal */}
        <SearchModal
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          projectId={projectId}
          onSelectChapter={handleSearchSelectChapter}
          onSelectCharacter={handleSearchSelectSettings}
          onSelectWorldRule={handleSearchSelectSettings}
        />

        {/* Preview Modal */}
        <WebNovelPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          chapterTitle={currentChapter?.title || ''}
          contentJson={currentChapter?.content_json ?? null}
        />
      </div>
    );
  }

  // ── Expert Mode Layout (existing) ─────────────────────────────────────────
  const headerBtnClass =
    'p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition';

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <header
        className={`bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 h-14 flex items-center px-4 gap-2 transition-all duration-300 ${
          focusMode ? 'opacity-0 hover:opacity-100 h-10' : ''
        }`}
      >
        {/* Left controls */}
        <button onClick={toggleLeftPanel} className={headerBtnClass} title="좌측 패널 토글">
          {leftPanelOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>

        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-gray-900 dark:text-gray-100 truncate">{project?.title}</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{currentBranch?.name || '브랜치 선택'}</p>
        </div>

        {/* Center controls — 3 grouped clusters with dividers */}
        <div className="flex items-center gap-0.5">
          {/* 검색 — 항상 표시 */}
          <button onClick={() => setIsSearchOpen(true)} className={headerBtnClass} title="검색 (Cmd+K)">
            <Search size={18} />
          </button>

          {/* 데스크톱 전용 도구 (모바일 숨김) */}
          <div className="hidden lg:flex items-center gap-0.5">
            <button onClick={() => setIsPreviewOpen(true)} className={headerBtnClass} title="플랫폼 미리보기">
              <Smartphone size={18} />
            </button>
            <button
              onClick={toggleSplitView}
              className={`${headerBtnClass} ${splitView ? 'bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-400' : ''}`}
              title="분할 뷰 (인물/세계관 참조)"
            >
              <Columns size={18} />
            </button>

            <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-1.5" />

            <button
              onClick={toggleTypewriterMode}
              className={`${headerBtnClass} ${typewriterMode ? 'bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-400' : ''}`}
              title="타이프라이터 모드"
            >
              <AlignCenter size={18} />
            </button>
            <button
              onClick={toggleFocusTimer}
              className={`${headerBtnClass} ${showFocusTimer ? 'bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-400' : ''}`}
              title="집중 타이머"
            >
              <Timer size={18} />
            </button>
            <button
              onClick={() => setFontFamily(fontFamily === 'sans' ? 'serif' : 'sans')}
              className={headerBtnClass}
              title={`폰트: ${fontFamily === 'sans' ? '산세리프' : '세리프'}`}
            >
              <Type size={18} />
            </button>
            <button onClick={toggleFocusMode} className={headerBtnClass} title="집중 모드 (Ctrl+Shift+F)">
              {focusMode ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>

            <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-1.5" />
          </div>

          {/* 테마 */}
          <button onClick={toggleDarkMode} className={headerBtnClass} title="다크모드 토글">
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        {/* Right controls */}
        <button onClick={toggleRightPanel} className={headerBtnClass} title="우측 패널 토글">
          {rightPanelOpen ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
        </button>

        <button
          onClick={() => router.push('/dashboard')}
          className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
        >
          대시보드
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mobile backdrop — 드로어 열렸을 때 탭하면 닫힘 */}
        {isMobile && !focusMode && (leftPanelOpen || rightPanelOpen) && (
          <div
            className="absolute inset-0 z-30 bg-black/40"
            onClick={() => { if (leftPanelOpen) toggleLeftPanel(); if (rightPanelOpen) toggleRightPanel(); }}
          />
        )}

        {/* Left Panel: Branch Manager (모바일은 오버레이 드로어) */}
        <div
          className={`transition-all duration-300 overflow-hidden shrink-0 ${
            isMobile ? 'absolute inset-y-0 left-0 z-40 bg-white dark:bg-gray-900 shadow-2xl' : ''
          }`}
          style={{ width: leftPanelOpen && !focusMode ? (isMobile ? 288 : leftPanelWidth) : 0 }}
        >
          <BranchPanel
            projectId={projectId}
            branches={branches}
            chapters={chapters}
            currentChapter={currentChapter}
            onSelectBranch={handleSelectBranch}
            onSelectChapter={handleSelectChapter}
            onBranchesChange={setBranches}
            onWidthChange={setLeftPanelWidth}
          />
        </div>

        {/* Split View Reference Panel */}
        {splitView && !focusMode && (
          <SplitViewPanel projectId={projectId} />
        )}

        {/* Center: Editor */}
        <Editor
          chapter={currentChapter}
          onSave={handleSaveChapter}
          isLoading={isLoading}
          projectId={projectId}
          onSelectionChange={setSelectedText}
          onPolishRequest={handlePolishRequest}
          insertTrigger={insertTrigger}
        />

        {/* Right Panel: AI Sidebar (모바일은 오버레이 드로어) */}
        <div
          className={`transition-all duration-300 overflow-hidden ${
            isMobile ? 'absolute inset-y-0 right-0 z-40 shadow-2xl' : ''
          } ${rightPanelOpen && !focusMode ? 'w-80' : 'w-0'}`}
        >
          <AISidebar
            projectId={projectId}
            chapterId={currentChapter?.id}
            chapterContent={chapterPlainText}
            chapterWordCount={currentChapter?.word_count ?? 0}
            onChapterRestore={handleChapterRestore}
            selectedText={selectedText}
            polishTrigger={polishTrigger}
            onInsert={(text) => setInsertTrigger({ content: text, id: Date.now() })}
          />
        </div>
      </div>

      {/* Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        projectId={projectId}
        onSelectChapter={handleSearchSelectChapter}
        onSelectCharacter={handleSearchSelectSettings}
        onSelectWorldRule={handleSearchSelectSettings}
      />

      {/* Preview Modal */}
      <WebNovelPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        chapterTitle={currentChapter?.title || ''}
        contentJson={currentChapter?.content_json ?? null}
      />
    </div>
  );
}
