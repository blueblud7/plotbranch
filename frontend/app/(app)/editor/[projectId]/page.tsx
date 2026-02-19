'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { projectsApi, chaptersApi, branchesApi } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store/authStore';
import Editor from '@/components/editor/Editor';
import BranchPanel from '@/components/editor/BranchPanel';
import AISidebar from '@/components/editor/AISidebar';
import { toast } from 'sonner';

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
  const [mounted, setMounted] = useState(false);

  const [project, setProject] = useState<Project | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [currentBranch, setCurrentBranch] = useState<Branch | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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

  const loadProject = async () => {
    try {
      const projectResponse = await projectsApi.getProject(projectId);
      setProject(projectResponse.data);

      // Load branches for this project
      const branchesResponse = await branchesApi.listProjectBranches(projectId);
      setBranches(branchesResponse.data);

      // Load chapters from first branch if exists
      if (branchesResponse.data.length > 0) {
        const firstBranch = branchesResponse.data[0];
        setCurrentBranch(firstBranch);
        const chaptersResponse = await chaptersApi.listBranchChapters(firstBranch.id);
        setChapters(chaptersResponse.data);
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
    } catch (error) {
      toast.error('챕터를 불러올 수 없습니다');
    }
  };

  const handleSelectChapter = async (chapterId: string) => {
    try {
      const response = await chaptersApi.getChapter(chapterId);
      setCurrentChapter(response.data);
    } catch (error) {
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
    } catch (error) {
      toast.error('저장 실패');
    }
  };

  const handleChapterRestore = async () => {
    if (!currentChapter) return;

    try {
      const response = await chaptersApi.getChapter(currentChapter.id);
      setCurrentChapter(response.data);
      toast.success('스냅샷이 복원되었습니다');
    } catch (error) {
      toast.error('챕터 데이터 갱신 실패');
    }
  };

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
    return <div className="flex items-center justify-center min-h-screen">로딩 중...</div>;
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 h-16 flex items-center px-6">
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900">{project?.title}</h1>
          <p className="text-sm text-gray-600">{currentBranch?.name || '브랜치 선택'}</p>
        </div>
        <button
          onClick={() => router.push('/dashboard')}
          className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
        >
          대시보드
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Branch Manager */}
        <BranchPanel
          projectId={projectId}
          branches={branches}
          chapters={chapters}
          currentChapter={currentChapter}
          onSelectBranch={handleSelectBranch}
          onSelectChapter={handleSelectChapter}
          onBranchesChange={setBranches}
        />

        {/* Center: Editor */}
        <Editor
          chapter={currentChapter}
          onSave={handleSaveChapter}
          isLoading={isLoading}
        />

        {/* Right Panel: AI Sidebar */}
        <AISidebar
          projectId={projectId}
          chapterId={currentChapter?.id}
          chapterContent={currentChapter ? getChapterPlainText(currentChapter.content_json) : ''}
          onChapterRestore={handleChapterRestore}
        />
      </div>
    </div>
  );
}
