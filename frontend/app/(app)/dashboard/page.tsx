'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { projectsApi } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store/authStore';
import { toast } from 'sonner';
import Link from 'next/link';
import { Plus, BookOpen, Moon, Sun, LogOut, Library, FileJson } from 'lucide-react';
import ProjectWizard from '@/components/ProjectWizard';
import EasyProjectCreator from '@/components/EasyProjectCreator';
import ModeSelector from '@/components/ModeSelector';
import DashboardReferenceModal from '@/components/DashboardReferenceModal';
import SettingsImportModal from '@/components/SettingsImportModal';
import { useEditorStore } from '@/lib/store/editorStore';

interface Project {
  id: string;
  title: string;
  description?: string;
  genre?: string;
  status: string;
  total_word_count: number;
  chapter_count: number;
  created_at: string;
  updated_at?: string;
}

const GENRE_COLORS: Record<string, string> = {
  '판타지': 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300',
  '현대 판타지': 'bg-accent-100 dark:bg-accent-900/30 text-accent-700 dark:text-accent-300',
  '무협': 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300',
  'SF': 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300',
  '로맨스 판타지': 'bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300',
  '현대물': 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300',
  '역사물': 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300',
};

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showWizard, setShowWizard] = useState(false);
  const [showEasyCreator, setShowEasyCreator] = useState(false);
  const { mode } = useEditorStore();
  const [isDark, setIsDark] = useState(false);
  const [refProject, setRefProject] = useState<{ id: string; title: string } | null>(null);
  const [importProject, setImportProject] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    setIsDark(document.documentElement.classList.contains('dark'));
    loadProjects();
  }, [mounted, isAuthenticated, router]);

  if (!mounted) return null;

  const toggleDark = () => {
    document.documentElement.classList.toggle('dark');
    setIsDark((v) => !v);
  };

  const loadProjects = async () => {
    try {
      const response = await projectsApi.listProjects();
      setProjects(response.data);
    } catch {
      toast.error('프로젝트를 불러올 수 없습니다');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewProject = () => {
    if (mode === 'easy') {
      setShowEasyCreator(true);
    } else {
      setShowWizard(true);
    }
  };

  const handleWizardComplete = (projectId: string) => {
    setShowWizard(false);
    setShowEasyCreator(false);
    router.push(`/editor/${projectId}`);
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
  };

  if (!isAuthenticated) {
    return <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-950">로딩 중...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 transition-colors">
      {/* Header */}
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookOpen size={22} className="text-accent-600" />
            <span className="text-lg font-bold text-gray-900 dark:text-gray-100">PlotBranch</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500 dark:text-gray-400 hidden sm:block">{user?.name}</span>
            <button onClick={toggleDark} className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button onClick={handleLogout} className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition" title="로그아웃">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Mode selector */}
        <ModeSelector />

        {/* Top bar */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">내 작품</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{projects.length}개의 프로젝트</p>
          </div>
          <button
            onClick={handleNewProject}
            className="flex items-center gap-2 px-5 py-2.5 bg-accent-600 hover:bg-accent-700 text-white text-sm font-semibold rounded-xl shadow transition"
          >
            <Plus size={16} /> 새 프로젝트
          </button>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white dark:bg-gray-900 rounded-2xl h-44 animate-pulse" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-20 h-20 bg-accent-50 dark:bg-accent-900/20 rounded-full flex items-center justify-center mb-5">
              <BookOpen size={36} className="text-accent-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">첫 번째 작품을 시작하세요</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-xs">
              마법사가 장르·캐릭터·세계관·스타일까지<br />단계별로 안내해 드립니다.
            </p>
            <button
              onClick={handleNewProject}
              className="flex items-center gap-2 px-6 py-3 bg-accent-600 hover:bg-accent-700 text-white font-semibold rounded-xl transition"
            >
              <Plus size={16} /> 새 프로젝트 만들기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* New project card */}
            <button
              onClick={handleNewProject}
              className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-accent-400 dark:hover:border-accent-500 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-gray-400 dark:text-gray-500 hover:text-accent-500 transition group min-h-[180px]"
            >
              <div className="w-12 h-12 rounded-full border-2 border-current flex items-center justify-center group-hover:bg-accent-50 dark:group-hover:bg-accent-900/20 transition">
                <Plus size={22} />
              </div>
              <span className="text-sm font-medium">새 프로젝트</span>
            </button>

            {/* Project cards */}
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/editor/${project.id}`}
                className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm hover:shadow-md border border-gray-100 dark:border-gray-800 p-6 transition flex flex-col group min-h-[180px]"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 leading-snug group-hover:text-accent-600 dark:group-hover:text-accent-400 transition line-clamp-2 flex-1 mr-2">
                    {project.title}
                  </h3>
                  {project.genre && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${GENRE_COLORS[project.genre] || 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>
                      {project.genre}
                    </span>
                  )}
                </div>

                {project.description && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-3 leading-relaxed flex-1">{project.description}</p>
                )}

                <div className="mt-auto pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-400 dark:text-gray-500">
                  <div className="flex items-center gap-3">
                    <span>{project.chapter_count} 챕터</span>
                    <span>{project.total_word_count.toLocaleString()} 단어</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{formatDate(project.updated_at || project.created_at)}</span>
                    <button
                      onClick={(e) => { e.preventDefault(); setRefProject({ id: project.id, title: project.title }); }}
                      className="p-1 rounded-md text-gray-400 hover:text-purple-500 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition"
                      title="참고자료"
                    >
                      <Library size={13} />
                    </button>
                    <button
                      onClick={(e) => { e.preventDefault(); setImportProject({ id: project.id, title: project.title }); }}
                      className="p-1 rounded-md text-gray-400 hover:text-accent-500 dark:hover:text-accent-400 hover:bg-accent-50 dark:hover:bg-accent-900/20 transition"
                      title="설정집 임포트"
                    >
                      <FileJson size={13} />
                    </button>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {/* Wizard Modal (Expert) */}
      {showWizard && (
        <ProjectWizard
          onComplete={handleWizardComplete}
          onCancel={() => setShowWizard(false)}
        />
      )}

      {/* Easy Creator Modal */}
      {showEasyCreator && (
        <EasyProjectCreator
          onComplete={handleWizardComplete}
          onCancel={() => setShowEasyCreator(false)}
        />
      )}

      {/* Reference Modal */}
      {refProject && (
        <DashboardReferenceModal
          projectId={refProject.id}
          projectTitle={refProject.title}
          onClose={() => setRefProject(null)}
        />
      )}

      {/* Settings Import Modal */}
      {importProject && (
        <SettingsImportModal
          projectId={importProject.id}
          projectTitle={importProject.title}
          onClose={() => setImportProject(null)}
        />
      )}
    </div>
  );
}
