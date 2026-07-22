'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Info, Zap, Plus, Trash2, Edit2, Download, MessageSquare, Wrench, Wand2, Brain, BookOpen, GitCompare, TrendingUp, ShieldCheck, ImagePlus, Loader2, ListTree, Shield, BookMarked } from 'lucide-react';
import { aiApi, charactersApi, worldRulesApi, snapshotsApi, aiChecksApi, progressionApi } from '@/lib/api-client';
import { toast } from 'sonner';
import Modal from '@/components/ui/Modal';
import AIChatPanel from './AIChatPanel';
import PlotGeneratorPanel from './PlotGeneratorPanel';
import StyleProfilePanel from './StyleProfilePanel';
import ReferenceAnalysisPanel from './ReferenceAnalysisPanel';
import DiffModal, { extractPlainText } from './DiffModal';
import StoryProgressionPanel from './StoryProgressionPanel';
import WritingAssistantPanel from './WritingAssistantPanel';
import OutlinePanel from './OutlinePanel';
import StoryGuardianPanel from './StoryGuardianPanel';
import LorebookPanel from './LorebookPanel';

interface AICheck {
  id: string;
  check_type: string;
  severity: 'error' | 'warning' | 'info';
  entity_name: string;
  description: string;
  resolved: boolean;
}

interface CharacterAppearance {
  age?: string;
  gender?: string;
  height?: string;
  weight?: string;
  hair?: string;
  eyes?: string;
  face?: string;
  body?: string;
  clothing_style?: string;
  special_marks?: string;
}

interface CharacterPersonality {
  traits?: string[];
  strengths?: string[];
  weaknesses?: string[];
  values?: string;
  fears?: string;
  desires?: string;
  speech_style?: string;
}

interface CharacterBackground {
  backstory?: string;
  occupation?: string;
  birthplace?: string;
  family?: string;
  skills?: string[];
  secrets?: string;
}

interface CharacterSpecies {
  major: string;
  minor?: string;
  description?: string;
}

interface CharacterProfile {
  species?: CharacterSpecies;
  appearance?: CharacterAppearance;
  personality?: CharacterPersonality;
  background?: CharacterBackground;
  role?: string;
  notes?: string;
  image_url?: string;
}

interface Character {
  id: string;
  name: string;
  aliases?: string;
  profile: CharacterProfile;
  created_at: string;
}

interface WorldRule {
  id: string;
  category: string;
  title?: string;
  created_at: string;
}

interface Snapshot {
  id: string;
  trigger_type: string;
  word_count?: number;
  snapshot_metadata: Record<string, any>;
  created_at: string;
}

interface AISidebarProps {
  projectId: string;
  chapterId?: string;
  chapterContent?: string;
  chapterWordCount?: number;
  onChapterRestore?: () => void;
  selectedText?: string;
  polishTrigger?: { text: string; action: string; id: number } | null;
  onInsert?: (text: string) => void;
}

export default function AISidebar({ projectId, chapterId, chapterContent = '', chapterWordCount = 0, onChapterRestore, selectedText, polishTrigger, onInsert }: AISidebarProps) {
  const [activeTab, setActiveTab] = useState<'write' | 'chat' | 'outline' | 'guardian' | 'lorebook' | 'ai' | 'tools' | 'settings' | 'history' | 'progression'>('write');
  const [isChecking, setIsChecking] = useState(false);
  const [isDeepChecking, setIsDeepChecking] = useState(false);
  const [deepCheckResult, setDeepCheckResult] = useState<any>(null);

  // AI Tab State
  const [aiChecks, setAIChecks] = useState<AICheck[]>([]);
  const [savedChecks, setSavedChecks] = useState<AICheck[]>([]);
  const [showResolvedChecks, setShowResolvedChecks] = useState(false);

  // Settings Tab State
  const [characters, setCharacters] = useState<Character[]>([]);
  const [generatingImageFor, setGeneratingImageFor] = useState<string | null>(null);
  const [worldRules, setWorldRules] = useState<WorldRule[]>([]);
  const [showCharacterModal, setShowCharacterModal] = useState(false);
  const [showWorldRuleModal, setShowWorldRuleModal] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);
  const [editingWorldRule, setEditingWorldRule] = useState<WorldRule | null>(null);
  const [isLoadingSettings, setIsLoadingSettings] = useState(false);

  // History Tab State
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);

  // Diff Modal State
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffOldText, setDiffOldText] = useState('');
  const [diffOldLabel, setDiffOldLabel] = useState('');

  // Switch to chat tab when polish is triggered
  useEffect(() => {
    if (polishTrigger) {
      setActiveTab('chat');
    }
  }, [polishTrigger]);

  // Load characters and world rules when Settings tab becomes active
  useEffect(() => {
    if (activeTab === 'settings') {
      loadCharacters();
      loadWorldRules();
    }
  }, [activeTab]);

  // Load snapshots when History tab becomes active
  useEffect(() => {
    if (activeTab === 'history' && chapterId) {
      loadSnapshots();
    }
  }, [activeTab, chapterId]);

  // Load saved AI checks when AI tab becomes active
  useEffect(() => {
    if (activeTab === 'ai' && chapterId) {
      loadSavedChecks();
    }
  }, [activeTab, chapterId]);

  // ===== Settings Tab: Characters =====
  const loadCharacters = async () => {
    setIsLoadingSettings(true);
    try {
      const response = await charactersApi.listProjectCharacters(projectId);
      setCharacters(response.data);
    } catch (error) {
      console.error('Failed to load characters:', error);
      toast.error('캐릭터를 불러올 수 없습니다');
    } finally {
      setIsLoadingSettings(false);
    }
  };

  const handleCreateCharacter = async (data: { name: string; aliases?: string; profile: CharacterProfile }) => {
    if (!data.name.trim()) {
      toast.error('캐릭터 이름을 입력해주세요');
      return;
    }

    try {
      await charactersApi.createCharacter({
        project_id: projectId,
        name: data.name,
        aliases: data.aliases,
        profile_json: data.profile,
      });
      toast.success('캐릭터가 추가되었습니다');
      loadCharacters();
      setShowCharacterModal(false);
    } catch (error) {
      console.error('Failed to create character:', error);
      toast.error('캐릭터 추가에 실패했습니다');
    }
  };

  const handleUpdateCharacter = async (characterId: string, data: { name: string; aliases?: string; profile: CharacterProfile }) => {
    if (!data.name.trim()) {
      toast.error('캐릭터 이름을 입력해주세요');
      return;
    }

    try {
      await charactersApi.updateCharacter(characterId, {
        name: data.name,
        aliases: data.aliases,
        profile_json: data.profile,
      });
      toast.success('캐릭터가 수정되었습니다');
      loadCharacters();
      setEditingCharacter(null);
      setShowCharacterModal(false);
    } catch (error) {
      console.error('Failed to update character:', error);
      toast.error('캐릭터 수정에 실패했습니다');
    }
  };

  const handleDeleteCharacter = async (characterId: string) => {
    if (!confirm('이 캐릭터를 삭제하시겠습니까?')) return;

    try {
      await charactersApi.deleteCharacter(characterId);
      toast.success('캐릭터가 삭제되었습니다');
      loadCharacters();
    } catch (error) {
      console.error('Failed to delete character:', error);
      toast.error('캐릭터 삭제에 실패했습니다');
    }
  };

  const handleGenerateImage = async (characterId: string) => {
    setGeneratingImageFor(characterId);
    try {
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') || '' : '';
      const res = await fetch(`${API_BASE_URL}/api/characters/${characterId}/generate-image`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || '이미지 생성 실패');
      }
      toast.success('캐릭터 이미지가 생성되었습니다');
      loadCharacters();
    } catch (e: any) {
      toast.error(e.message || '이미지 생성 중 오류가 발생했습니다');
    } finally {
      setGeneratingImageFor(null);
    }
  };

  // ===== Settings Tab: World Rules =====
  const loadWorldRules = async () => {
    try {
      const response = await worldRulesApi.listProjectWorldRules(projectId);
      setWorldRules(response.data);
    } catch (error) {
      console.error('Failed to load world rules:', error);
      toast.error('세계관 규칙을 불러올 수 없습니다');
    }
  };

  const handleCreateWorldRule = async (category: string, title: string, ruleText: string) => {
    if (!category.trim() || !ruleText.trim()) {
      toast.error('필수 항목을 입력해주세요');
      return;
    }

    try {
      await worldRulesApi.createWorldRule({
        project_id: projectId,
        category,
        title: title || undefined,
        rule_text: ruleText,
      });
      toast.success('규칙이 추가되었습니다');
      loadWorldRules();
      setShowWorldRuleModal(false);
    } catch (error) {
      console.error('Failed to create world rule:', error);
      toast.error('규칙 추가에 실패했습니다');
    }
  };

  const handleUpdateWorldRule = async (worldRuleId: string, category: string, title: string, ruleText: string) => {
    if (!category.trim() || !ruleText.trim()) {
      toast.error('필수 항목을 입력해주세요');
      return;
    }

    try {
      await worldRulesApi.updateWorldRule(worldRuleId, {
        category,
        title: title || undefined,
        rule_text: ruleText,
      });
      toast.success('규칙이 수정되었습니다');
      loadWorldRules();
      setEditingWorldRule(null);
      setShowWorldRuleModal(false);
    } catch (error) {
      console.error('Failed to update world rule:', error);
      toast.error('규칙 수정에 실패했습니다');
    }
  };

  const handleDeleteWorldRule = async (worldRuleId: string) => {
    if (!confirm('이 규칙을 삭제하시겠습니까?')) return;

    try {
      await worldRulesApi.deleteWorldRule(worldRuleId);
      toast.success('규칙이 삭제되었습니다');
      loadWorldRules();
    } catch (error) {
      console.error('Failed to delete world rule:', error);
      toast.error('규칙 삭제에 실패했습니다');
    }
  };

  // ===== History Tab: Snapshots =====
  const loadSnapshots = async () => {
    if (!chapterId) return;
    setIsLoadingSnapshots(true);
    try {
      const response = await snapshotsApi.listChapterSnapshots(chapterId);
      setSnapshots(response.data);
    } catch (error) {
      console.error('Failed to load snapshots:', error);
      toast.error('히스토리를 불러올 수 없습니다');
    } finally {
      setIsLoadingSnapshots(false);
    }
  };

  const handleCreateSnapshot = async () => {
    if (!chapterId) return;

    try {
      await snapshotsApi.createManualSnapshot({
        chapter_id: chapterId,
      });
      toast.success('스냅샷이 생성되었습니다');
      loadSnapshots();
    } catch (error) {
      console.error('Failed to create snapshot:', error);
      toast.error('스냅샷 생성에 실패했습니다');
    }
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    if (!confirm('이 스냅샷으로 복원하시겠습니까? 현재 내용은 백업으로 저장됩니다.')) return;

    try {
      await snapshotsApi.restoreSnapshot(snapshotId);
      toast.success('스냅샷이 복원되었습니다');
      loadSnapshots();
      if (onChapterRestore) {
        onChapterRestore();
      }
    } catch (error) {
      console.error('Failed to restore snapshot:', error);
      toast.error('스냅샷 복원에 실패했습니다');
    }
  };

  const handleDiffSnapshot = async (snapshotId: string, snapshotDate: string) => {
    try {
      const res = await snapshotsApi.getSnapshot(snapshotId);
      const snapshotText = extractPlainText(res.data.content_json);
      setDiffOldText(snapshotText);
      setDiffOldLabel(snapshotDate);
      setDiffOpen(true);
    } catch {
      toast.error('스냅샷을 불러올 수 없습니다');
    }
  };

  // ===== AI Tab: Check Consistency =====
  const handleRunAICheck = async () => {
    if (!chapterId || !chapterContent.trim()) {
      toast.error('챕터 내용을 먼저 작성해주세요');
      return;
    }

    setIsChecking(true);
    try {
      const response = await aiApi.checkConsistency({
        chapter_id: chapterId,
        chapter_content: chapterContent,
        characters: characters as any[],
        world_rules: worldRules as any[],
      });
      setAIChecks(response.data.checks || []);
      await loadSavedChecks();
      toast.success('정합성 체크 완료');
    } catch (error) {
      console.error('AI check failed:', error);
      toast.error('정합성 체크 중 오류가 발생했습니다');
      setAIChecks([]);
    } finally {
      setIsChecking(false);
    }
  };

  const handleRunDeepCheck = async () => {
    if (!chapterId) {
      toast.error('챕터를 선택해주세요');
      return;
    }
    setIsDeepChecking(true);
    setDeepCheckResult(null);
    try {
      const res = await progressionApi.deepCheck(projectId, chapterId);
      setDeepCheckResult(res.data);
      await loadSavedChecks();
      toast.success('심층 검증 완료');
    } catch {
      toast.error('심층 검증 중 오류가 발생했습니다');
    } finally {
      setIsDeepChecking(false);
    }
  };

  // ===== AI Tab: Saved Checks =====
  const loadSavedChecks = async () => {
    if (!chapterId) return;

    try {
      const response = await aiChecksApi.listChapterChecks(chapterId, showResolvedChecks);
      setSavedChecks(response.data);
    } catch (error) {
      console.error('Failed to load saved checks:', error);
    }
  };

  const handleMarkResolved = async (checkId: string) => {
    try {
      await aiChecksApi.resolveCheck(checkId);
      toast.success('항목이 해결됨으로 표시되었습니다');
      await loadSavedChecks();
    } catch (error) {
      console.error('Failed to mark check as resolved:', error);
      toast.error('해결 표시에 실패했습니다');
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'error':
        return <AlertCircle className="text-red-600 dark:text-red-400" size={18} />;
      case 'warning':
        return <AlertCircle className="text-yellow-600 dark:text-yellow-400" size={18} />;
      case 'info':
        return <Info className="text-violet-600 dark:text-violet-400" size={18} />;
      default:
        return null;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  // 10개 탭을 4개 그룹으로 재조직 (집필 / 일관성 / 구조 / 도구)
  const AI_GROUPS = [
    { key: 'write', label: '집필', icon: Wand2, tabs: [
      { id: 'write', label: '쓰기', icon: Wand2 },
      { id: 'chat', label: '채팅', icon: MessageSquare },
    ] },
    { key: 'consistency', label: '일관성', icon: Shield, tabs: [
      { id: 'guardian', label: '가디언', icon: Shield },
      { id: 'lorebook', label: '설정집', icon: BookMarked },
      { id: 'ai', label: '검사', icon: Zap },
    ] },
    { key: 'structure', label: '구조', icon: ListTree, tabs: [
      { id: 'outline', label: '비트', icon: ListTree },
      { id: 'progression', label: '추적', icon: TrendingUp },
    ] },
    { key: 'more', label: '도구', icon: Wrench, tabs: [
      { id: 'tools', label: '생성', icon: Wrench },
      { id: 'history', label: '기록', icon: BookOpen },
      { id: 'settings', label: '설정', icon: Info },
    ] },
  ] as const;
  const activeGroup = AI_GROUPS.find((g) => g.tabs.some((t) => t.id === activeTab)) || AI_GROUPS[0];

  return (
    <div className="w-80 bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden">
      {/* Grouped 2-tier navigation (10 tabs → 4 groups) */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        {/* Primary: 4 groups */}
        <div className="flex gap-1 p-1.5">
          {AI_GROUPS.map((g) => {
            const Icon = g.icon;
            const isActive = g.key === activeGroup.key;
            return (
              <button
                key={g.key}
                onClick={() => { if (!g.tabs.some((t) => t.id === activeTab)) setActiveTab(g.tabs[0].id); }}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium transition ${
                  isActive
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                <Icon size={13} />
                {g.label}
              </button>
            );
          })}
        </div>
        {/* Secondary: sub-tabs of active group */}
        {activeGroup.tabs.length > 1 && (
          <div className="flex gap-1 px-2 pb-1.5">
            {activeGroup.tabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition ${
                    isActive
                      ? 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 font-medium'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                  }`}
                >
                  <Icon size={12} />
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto flex flex-col">
        {/* ===== Write Tab ===== */}
        {activeTab === 'write' && (
          <WritingAssistantPanel
            projectId={projectId}
            chapterId={chapterId}
            chapterContent={chapterContent}
            onInsert={onInsert ?? (() => {})}
          />
        )}

        {/* ===== Chat Tab ===== */}
        {activeTab === 'chat' && (
          <AIChatPanel
            projectId={projectId}
            chapterId={chapterId}
            chapterContent={chapterContent}
            selectedText={selectedText}
            polishTrigger={polishTrigger}
          />
        )}

        {/* ===== Outline Tab ===== */}
        {activeTab === 'outline' && (
          <OutlinePanel chapterId={chapterId} chapterWordCount={chapterWordCount} />
        )}

        {/* ===== Story Guardian Tab ===== */}
        {activeTab === 'guardian' && (
          <StoryGuardianPanel projectId={projectId} chapterId={chapterId} />
        )}

        {/* ===== Lorebook Tab ===== */}
        {activeTab === 'lorebook' && (
          <LorebookPanel projectId={projectId} chapterContent={chapterContent} />
        )}

        {/* ===== Tools Tab ===== */}
        {activeTab === 'tools' && (
          <div className="p-4 space-y-6">
            {/* Plot Generator */}
            <div>
              <h3 className="font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                <Wand2 size={16} />
                플롯 생성기
              </h3>
              <PlotGeneratorPanel projectId={projectId} />
            </div>

            {/* Style Profile */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h3 className="font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                <Brain size={16} />
                스타일 학습
              </h3>
              <StyleProfilePanel projectId={projectId} />
            </div>

            {/* Reference Analysis */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h3 className="font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                <BookOpen size={16} />
                레퍼런스 분석
              </h3>
              <ReferenceAnalysisPanel projectId={projectId} chapterContent={chapterContent} />
            </div>
          </div>
        )}

        {/* ===== Progression Tab ===== */}
        {activeTab === 'progression' && (
          <div className="p-4">
            <StoryProgressionPanel projectId={projectId} chapterId={chapterId} />
          </div>
        )}

        {/* ===== AI Tab ===== */}
        {activeTab === 'ai' && (
          <div className="p-4 space-y-4">
            {/* 기본 정합성 체크 */}
            <button
              onClick={handleRunAICheck}
              disabled={!chapterId || isChecking}
              className="w-full px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium"
            >
              <Zap size={18} />
              {isChecking ? '검사 중...' : '정합성 체크'}
            </button>

            {/* 심층 검증 버튼 */}
            <button
              onClick={handleRunDeepCheck}
              disabled={!chapterId || isDeepChecking}
              className="w-full px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium"
            >
              <ShieldCheck size={18} />
              {isDeepChecking ? '심층 분석 중...' : '심층 검증 (말투·플롯·문체)'}
            </button>

            {/* 심층 검증 결과 */}
            {deepCheckResult && (
              <div className="space-y-3 border-t border-gray-200 dark:border-gray-700 pt-3">
                <p className="text-xs font-semibold text-violet-600 dark:text-violet-400">심층 검증 결과</p>
                {deepCheckResult.overall && (
                  <p className="text-sm text-gray-700 dark:text-gray-300 bg-violet-50 dark:bg-violet-900/20 rounded-lg p-2">{deepCheckResult.overall}</p>
                )}
                {(['voice_issues', 'plot_issues', 'style_issues'] as const).map((key) => {
                  const issues = deepCheckResult[key] || [];
                  if (issues.length === 0) return null;
                  const labels: Record<string, string> = {
                    voice_issues: '🗣 말투·성격',
                    plot_issues: '📖 플롯 연속성',
                    style_issues: '✍️ 문체',
                  };
                  return (
                    <div key={key}>
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{labels[key]}</p>
                      {issues.map((issue: any, i: number) => (
                        <div key={i} className={`p-2 rounded-lg mb-1.5 text-xs border ${
                          issue.severity === 'error' ? 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20' :
                          issue.severity === 'warning' ? 'border-yellow-300 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-900/20' :
                          'border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20'
                        }`}>
                          {issue.character && <p className="font-semibold text-gray-800 dark:text-gray-200">{issue.character}</p>}
                          <p className="text-gray-700 dark:text-gray-300">{issue.description}</p>
                          {issue.snippet && <p className="mt-1 italic text-gray-500 dark:text-gray-400">"{issue.snippet}"</p>}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Current Checks */}
            {aiChecks.length > 0 && (
              <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">현재 검사 결과</p>
                <div className="space-y-2">
                  {aiChecks.map((check) => (
                    <div key={check.id} className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg bg-violet-50 dark:bg-violet-900/20">
                      <div className="flex items-start gap-2 mb-2">
                        {getSeverityIcon(check.severity)}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm text-gray-900 dark:text-gray-100 truncate">
                            {check.entity_name}
                          </p>
                          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                            {check.check_type.replace(/_/g, ' ')}
                          </p>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        {check.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Saved Checks Section */}
            <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-gray-600 dark:text-gray-400">이전 검사 결과</p>
                <label className="flex items-center gap-1 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showResolvedChecks}
                    onChange={(e) => {
                      setShowResolvedChecks(e.target.checked);
                      loadSavedChecks();
                    }}
                    className="w-3 h-3"
                  />
                  <span className="text-gray-600 dark:text-gray-400">해결된 항목</span>
                </label>
              </div>

              {savedChecks.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-500">저장된 검사가 없습니다</p>
              ) : (
                <div className="space-y-2">
                  {savedChecks.map((check) => (
                    <div key={check.id} className="p-2 border border-gray-200 dark:border-gray-700 rounded-lg">
                      <div className="flex items-start gap-2">
                        {getSeverityIcon(check.severity)}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-xs text-gray-900 dark:text-gray-100 truncate">
                            {check.entity_name}
                          </p>
                          <p className="text-xs text-gray-700 dark:text-gray-300 mt-1 line-clamp-2">
                            {check.description}
                          </p>
                        </div>
                      </div>
                      {!check.resolved && (
                        <button
                          onClick={() => handleMarkResolved(check.id)}
                          className="mt-2 w-full text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded transition"
                        >
                          해결됨
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===== Settings Tab ===== */}
        {activeTab === 'settings' && (
          <div className="p-4 space-y-6">
            {/* Characters Section */}
            <div>
              <h3 className="font-medium text-gray-900 dark:text-gray-100 mb-3">캐릭터 설정</h3>
              {isLoadingSettings ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">로딩 중...</p>
              ) : characters.length === 0 ? (
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">아직 등록된 캐릭터가 없습니다</p>
              ) : (
                <div className="space-y-2 mb-3">
                  {characters.map((char) => (
                    <div key={char.id} className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg">
                      <div className="flex items-start gap-2.5">
                        {/* 캐릭터 아바타 */}
                        <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                          {char.profile?.image_url ? (
                            <img
                              src={char.profile.image_url}
                              alt={char.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-lg font-bold text-gray-400 dark:text-gray-500">
                              {char.name[0]}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-medium text-sm text-gray-900 dark:text-gray-100">{char.name}</p>
                            {char.profile?.role && (
                              <span className="text-xs bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-400 px-1.5 py-0.5 rounded">{char.profile.role}</span>
                            )}
                            {char.profile?.species?.major && (
                              <span className="text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400 px-1.5 py-0.5 rounded">
                                {char.profile.species.major}{char.profile.species.minor ? ` · ${char.profile.species.minor}` : ''}
                              </span>
                            )}
                          </div>
                          {char.aliases && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">별명: {char.aliases}</p>}
                          {char.profile?.personality?.traits && char.profile.personality.traits.length > 0 && (
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">{char.profile.personality.traits.join(', ')}</p>
                          )}
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => handleGenerateImage(char.id)}
                            disabled={generatingImageFor === char.id}
                            title={char.profile?.image_url ? '이미지 재생성' : '이미지 생성'}
                            className="p-1 text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition disabled:opacity-40"
                          >
                            {generatingImageFor === char.id
                              ? <Loader2 size={15} className="animate-spin" />
                              : <ImagePlus size={15} />}
                          </button>
                          <button
                            onClick={() => {
                              setEditingCharacter(char);
                              setShowCharacterModal(true);
                            }}
                            className="p-1 text-gray-600 dark:text-gray-400 hover:text-violet-600 dark:hover:text-violet-400 transition"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleDeleteCharacter(char.id)}
                            className="p-1 text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={() => {
                  setEditingCharacter(null);
                  setShowCharacterModal(true);
                }}
                className="w-full px-3 py-2 text-sm bg-violet-100 dark:bg-violet-900/30 hover:bg-violet-200 dark:hover:bg-violet-900/50 text-violet-600 dark:text-violet-400 rounded-lg transition font-medium flex items-center justify-center gap-2"
              >
                <Plus size={16} />
                캐릭터 추가
              </button>
            </div>

            {/* World Rules Section */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h3 className="font-medium text-gray-900 dark:text-gray-100 mb-3">세계관 규칙</h3>
              {worldRules.length === 0 ? (
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">아직 등록된 규칙이 없습니다</p>
              ) : (
                <div className="space-y-2 mb-3">
                  {worldRules.map((rule) => (
                    <div key={rule.id} className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-gray-900 dark:text-gray-100">{rule.title || rule.category}</p>
                        <p className="text-xs text-gray-600 dark:text-gray-400">{rule.category}</p>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setEditingWorldRule(rule);
                            setShowWorldRuleModal(true);
                          }}
                          className="p-1 text-gray-600 dark:text-gray-400 hover:text-violet-600 dark:hover:text-violet-400 transition"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteWorldRule(rule.id)}
                          className="p-1 text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={() => {
                  setEditingWorldRule(null);
                  setShowWorldRuleModal(true);
                }}
                className="w-full px-3 py-2 text-sm bg-violet-100 dark:bg-violet-900/30 hover:bg-violet-200 dark:hover:bg-violet-900/50 text-violet-600 dark:text-violet-400 rounded-lg transition font-medium flex items-center justify-center gap-2"
              >
                <Plus size={16} />
                규칙 추가
              </button>
            </div>
          </div>
        )}

        {/* ===== History Tab ===== */}
        {activeTab === 'history' && (
          <div className="p-4 space-y-4">
            {!chapterId ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <p className="text-sm">챕터를 선택해주세요</p>
              </div>
            ) : (
              <>
                <button
                  onClick={handleCreateSnapshot}
                  className="w-full px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium"
                >
                  <Plus size={18} />
                  수동 스냅샷 생성
                </button>

                {isLoadingSnapshots ? (
                  <p className="text-center py-4 text-gray-500 dark:text-gray-400">로딩 중...</p>
                ) : snapshots.length === 0 ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <p className="text-sm">히스토리가 없습니다</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {snapshots.map((snapshot) => (
                      <div key={snapshot.id} className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-gray-900 dark:text-gray-100">
                              {snapshot.trigger_type === 'manual' ? '수동' : '자동'} 스냅샷
                            </p>
                            <p className="text-xs text-gray-600 dark:text-gray-400">{formatDate(snapshot.created_at)}</p>
                            {snapshot.word_count && (
                              <p className="text-xs text-gray-600 dark:text-gray-400">{snapshot.word_count.toLocaleString()} 단어</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleDiffSnapshot(snapshot.id, formatDate(snapshot.created_at))}
                            className="flex-1 text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 hover:bg-violet-100 dark:hover:bg-violet-900/30 text-violet-600 dark:text-violet-400 rounded transition flex items-center justify-center gap-1"
                          >
                            <GitCompare size={14} />
                            비교
                          </button>
                          <button
                            onClick={() => handleRestoreSnapshot(snapshot.id)}
                            className="flex-1 text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded transition flex items-center justify-center gap-1"
                          >
                            <Download size={14} />
                            복원
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Character Modal */}
      <Modal
        isOpen={showCharacterModal}
        onClose={() => {
          setShowCharacterModal(false);
          setEditingCharacter(null);
        }}
        title={editingCharacter ? '캐릭터 수정' : '캐릭터 추가'}
      >
        <CharacterFormContent
          character={editingCharacter}
          onSubmit={(data) => {
            if (editingCharacter) {
              handleUpdateCharacter(editingCharacter.id, data);
            } else {
              handleCreateCharacter(data);
            }
          }}
          onCancel={() => {
            setShowCharacterModal(false);
            setEditingCharacter(null);
          }}
        />
      </Modal>

      {/* World Rule Modal */}
      <Modal
        isOpen={showWorldRuleModal}
        onClose={() => {
          setShowWorldRuleModal(false);
          setEditingWorldRule(null);
        }}
        title={editingWorldRule ? '규칙 수정' : '규칙 추가'}
      >
        <WorldRuleFormContent
          worldRule={editingWorldRule}
          onSubmit={(category, title, ruleText) => {
            if (editingWorldRule) {
              handleUpdateWorldRule(editingWorldRule.id, category, title, ruleText);
            } else {
              handleCreateWorldRule(category, title, ruleText);
            }
          }}
          onCancel={() => {
            setShowWorldRuleModal(false);
            setEditingWorldRule(null);
          }}
        />
      </Modal>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-gray-700 p-3 text-xs text-gray-500 dark:text-gray-500 text-center">
        AI 기능은 Claude 기반입니다
      </div>

      {/* Diff Modal */}
      <DiffModal
        isOpen={diffOpen}
        onClose={() => setDiffOpen(false)}
        oldText={diffOldText}
        newText={chapterContent}
        oldLabel={diffOldLabel}
        newLabel="현재"
      />
    </div>
  );
}

// Character Form Component
function CharacterFormContent({
  character,
  onSubmit,
  onCancel,
}: {
  character: Character | null;
  onSubmit: (data: { name: string; aliases?: string; profile: CharacterProfile }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(character?.name || '');
  const [aliases, setAliases] = useState(character?.aliases || '');
  const [role, setRole] = useState(character?.profile?.role || '');
  const [notes, setNotes] = useState(character?.profile?.notes || '');

  // 종족
  const existingMajor = character?.profile?.species?.major || '';
  const [speciesMajor, setSpeciesMajor] = useState(existingMajor);
  const [speciesMinor, setSpeciesMinor] = useState(character?.profile?.species?.minor || '');
  const [speciesDesc, setSpeciesDesc] = useState(character?.profile?.species?.description || '');
  // 대분류 직접 입력 모드: 저장된 값이 미리 정의된 목록에 없으면 커스텀으로 시작
  const [customMajorMode, setCustomMajorMode] = useState(
    !!existingMajor && !['인간','동물형','기계/AI','외계인','판타지종족','신/정령','언데드','식물/균류','기타'].includes(existingMajor)
  );
  const [, setCustomMinorMode] = useState(false);

  // 외모
  const [age, setAge] = useState(character?.profile?.appearance?.age || '');
  const [gender, setGender] = useState(character?.profile?.appearance?.gender || '');
  const [height, setHeight] = useState(character?.profile?.appearance?.height || '');
  const [hair, setHair] = useState(character?.profile?.appearance?.hair || '');
  const [eyes, setEyes] = useState(character?.profile?.appearance?.eyes || '');
  const [face, setFace] = useState(character?.profile?.appearance?.face || '');
  const [clothingStyle, setClothingStyle] = useState(character?.profile?.appearance?.clothing_style || '');
  const [specialMarks, setSpecialMarks] = useState(character?.profile?.appearance?.special_marks || '');

  // 성격
  const [traitsText, setTraitsText] = useState((character?.profile?.personality?.traits || []).join(', '));
  const [strengthsText, setStrengthsText] = useState((character?.profile?.personality?.strengths || []).join(', '));
  const [weaknessesText, setWeaknessesText] = useState((character?.profile?.personality?.weaknesses || []).join(', '));
  const [values, setValues] = useState(character?.profile?.personality?.values || '');
  const [fears, setFears] = useState(character?.profile?.personality?.fears || '');
  const [desires, setDesires] = useState(character?.profile?.personality?.desires || '');
  const [speechStyle, setSpeechStyle] = useState(character?.profile?.personality?.speech_style || '');

  // 배경
  const [backstory, setBackstory] = useState(character?.profile?.background?.backstory || '');
  const [occupation, setOccupation] = useState(character?.profile?.background?.occupation || '');
  const [birthplace, setBirthplace] = useState(character?.profile?.background?.birthplace || '');
  const [family, setFamily] = useState(character?.profile?.background?.family || '');
  const [skillsText, setSkillsText] = useState((character?.profile?.background?.skills || []).join(', '));
  const [secrets, setSecrets] = useState(character?.profile?.background?.secrets || '');

  const toList = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);

  const handleSubmit = () => {
    onSubmit({
      name,
      aliases: aliases || undefined,
      profile: {
        role: role || undefined,
        notes: notes || undefined,
        species: speciesMajor ? {
          major: speciesMajor,
          minor: speciesMinor || undefined,
          description: speciesDesc || undefined,
        } : undefined,
        appearance: {
          age: age || undefined,
          gender: gender || undefined,
          height: height || undefined,
          hair: hair || undefined,
          eyes: eyes || undefined,
          face: face || undefined,
          clothing_style: clothingStyle || undefined,
          special_marks: specialMarks || undefined,
        },
        personality: {
          traits: toList(traitsText),
          strengths: toList(strengthsText),
          weaknesses: toList(weaknessesText),
          values: values || undefined,
          fears: fears || undefined,
          desires: desires || undefined,
          speech_style: speechStyle || undefined,
        },
        background: {
          backstory: backstory || undefined,
          occupation: occupation || undefined,
          birthplace: birthplace || undefined,
          family: family || undefined,
          skills: toList(skillsText),
          secrets: secrets || undefined,
        },
      },
    });
  };

  const SPECIES_MINOR_MAP: Record<string, string[]> = {
    '인간': ['현대인', '중세인', '미래인', '원시인', '혼혈인'],
    '동물형': ['포유류형', '파충류형', '조류형', '어류형', '곤충형', '거미형', '혼종'],
    '기계/AI': ['안드로이드', '사이보그', 'AI', '전투로봇', '나노봇군체', '드론형'],
    '외계인': ['회색외계인', '파충류형', '곤충형', '에너지체', '수생형', '가스체', '결정체'],
    '판타지종족': ['엘프', '드워프', '오크', '하플링', '고블린', '트롤', '용족', '뱀파이어', '늑대인간', '천사족', '악마족', '요정', '머메이드', '켄타우로스', '미노타우로스'],
    '신/정령': ['신', '반신', '정령', '악신', '수호신', '아바타', '화신'],
    '언데드': ['좀비', '스켈레톤', '리치', '유령', '구울', '드라우그르', '무첨'],
    '식물/균류': ['나무인간', '균사체', '꽃정령', '덩굴형', '포자형'],
    '기타': ['혼종', '돌연변이', '우주적존재', '개념체', '시간존재', '차원존재'],
  };
  const SPECIES_MAJOR_LIST = Object.keys(SPECIES_MINOR_MAP);

  const inputCls = 'w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500';
  const labelCls = 'block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1';
  const sectionCls = 'border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2';
  const sectionTitleCls = 'text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2';

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
      {/* 기본 정보 */}
      <div className={sectionCls}>
        <p className={sectionTitleCls}>기본 정보</p>
        <div>
          <label className={labelCls}>이름 *</label>
          <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="홍길동" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>별명/다른 이름 (쉼표 구분)</label>
          <input type="text" value={aliases} onChange={e => setAliases(e.target.value)} placeholder="길동, 의적" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>작품 내 역할</label>
          <input type="text" value={role} onChange={e => setRole(e.target.value)} placeholder="주인공, 조력자, 빌런 등" className={inputCls} />
        </div>
      </div>

      {/* 종족/분류 */}
      <div className={sectionCls}>
        <p className={sectionTitleCls}>종족 / 분류</p>

        {/* 대분류 */}
        <div>
          <label className={labelCls}>대분류</label>
          {customMajorMode ? (
            <div className="flex gap-1">
              <input
                type="text"
                value={speciesMajor}
                onChange={e => setSpeciesMajor(e.target.value)}
                placeholder="예: 반신반마, 키메라, 정신체..."
                className={inputCls}
                autoFocus
              />
              <button
                type="button"
                onClick={() => { setCustomMajorMode(false); setSpeciesMajor(''); setSpeciesMinor(''); }}
                className="shrink-0 px-2 py-1 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg"
              >
                목록
              </button>
            </div>
          ) : (
            <div className="flex gap-1">
              <select
                value={speciesMajor}
                onChange={e => { setSpeciesMajor(e.target.value); setSpeciesMinor(''); }}
                className={inputCls}
              >
                <option value="">선택 안 함</option>
                {SPECIES_MAJOR_LIST.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => { setCustomMajorMode(true); setSpeciesMajor(''); setSpeciesMinor(''); }}
                className="shrink-0 px-2 py-1 text-xs text-gray-500 hover:text-purple-600 dark:hover:text-purple-400 border border-gray-300 dark:border-gray-600 rounded-lg whitespace-nowrap"
              >
                + 직접
              </button>
            </div>
          )}
        </div>

        {/* 소분류 */}
        {(speciesMajor || customMajorMode) && (
          <div>
            <label className={labelCls}>소분류</label>
            <input
              type="text"
              value={speciesMinor}
              onChange={e => { setSpeciesMinor(e.target.value); setCustomMinorMode(true); }}
              placeholder="직접 입력 또는 아래 칩 선택"
              className={inputCls}
            />
            {/* 제안 칩 — 대분류가 미리 정의된 경우만 */}
            {SPECIES_MINOR_MAP[speciesMajor] && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {SPECIES_MINOR_MAP[speciesMajor].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => { setSpeciesMinor(m); setCustomMinorMode(false); }}
                    className={`text-xs px-2 py-0.5 rounded-full border transition ${
                      speciesMinor === m
                        ? 'bg-purple-100 dark:bg-purple-900/40 border-purple-400 text-purple-700 dark:text-purple-300'
                        : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-purple-400 hover:text-purple-600 dark:hover:text-purple-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <label className={labelCls}>종족 특성 메모 (선택)</label>
          <input
            type="text"
            value={speciesDesc}
            onChange={e => setSpeciesDesc(e.target.value)}
            placeholder="반인반수, 날개 있음, 기계 심장 보유 등"
            className={inputCls}
          />
        </div>
      </div>

      {/* 외모 */}
      <div className={sectionCls}>
        <p className={sectionTitleCls}>외모</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>나이</label>
            <input type="text" value={age} onChange={e => setAge(e.target.value)} placeholder="20대 초반" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>성별</label>
            <input type="text" value={gender} onChange={e => setGender(e.target.value)} placeholder="남성" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>키/체형</label>
            <input type="text" value={height} onChange={e => setHeight(e.target.value)} placeholder="175cm" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>머리카락</label>
            <input type="text" value={hair} onChange={e => setHair(e.target.value)} placeholder="검은색 단발" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>눈</label>
            <input type="text" value={eyes} onChange={e => setEyes(e.target.value)} placeholder="날카로운 검은 눈" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>얼굴 특징</label>
            <input type="text" value={face} onChange={e => setFace(e.target.value)} placeholder="날카로운 턱선" className={inputCls} />
          </div>
        </div>
        <div>
          <label className={labelCls}>복장 스타일</label>
          <input type="text" value={clothingStyle} onChange={e => setClothingStyle(e.target.value)} placeholder="검은 도복" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>특이사항 (흉터, 문신 등)</label>
          <input type="text" value={specialMarks} onChange={e => setSpecialMarks(e.target.value)} placeholder="왼쪽 뺨에 흉터" className={inputCls} />
        </div>
      </div>

      {/* 성격 */}
      <div className={sectionCls}>
        <p className={sectionTitleCls}>성격</p>
        <div>
          <label className={labelCls}>성격 특성 (쉼표 구분)</label>
          <input type="text" value={traitsText} onChange={e => setTraitsText(e.target.value)} placeholder="정의감 강함, 충동적" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>장점 (쉼표 구분)</label>
          <input type="text" value={strengthsText} onChange={e => setStrengthsText(e.target.value)} placeholder="뛰어난 판단력" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>단점 (쉼표 구분)</label>
          <input type="text" value={weaknessesText} onChange={e => setWeaknessesText(e.target.value)} placeholder="감정 조절 부족" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>가치관</label>
          <input type="text" value={values} onChange={e => setValues(e.target.value)} placeholder="약자를 지키는 것" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>두려움/약점</label>
          <input type="text" value={fears} onChange={e => setFears(e.target.value)} placeholder="소중한 사람을 잃는 것" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>욕망/목표</label>
          <input type="text" value={desires} onChange={e => setDesires(e.target.value)} placeholder="세상의 불평등을 바로잡기" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>말투/말버릇</label>
          <input type="text" value={speechStyle} onChange={e => setSpeechStyle(e.target.value)} placeholder="거칠지만 솔직한 말투" className={inputCls} />
        </div>
      </div>

      {/* 배경 */}
      <div className={sectionCls}>
        <p className={sectionTitleCls}>배경/설정</p>
        <div>
          <label className={labelCls}>직업/역할</label>
          <input type="text" value={occupation} onChange={e => setOccupation(e.target.value)} placeholder="의적" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>출신지</label>
          <input type="text" value={birthplace} onChange={e => setBirthplace(e.target.value)} placeholder="경기도 광주" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>가족 관계</label>
          <input type="text" value={family} onChange={e => setFamily(e.target.value)} placeholder="서자 출신, 형제 3명" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>능력/기술 (쉼표 구분)</label>
          <input type="text" value={skillsText} onChange={e => setSkillsText(e.target.value)} placeholder="검술, 경공, 변장술" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>과거 이야기</label>
          <textarea value={backstory} onChange={e => setBackstory(e.target.value)} placeholder="서자 출신으로 차별을 받으며 자랐다..." rows={3} className={inputCls + ' resize-none'} />
        </div>
        <div>
          <label className={labelCls}>비밀</label>
          <textarea value={secrets} onChange={e => setSecrets(e.target.value)} placeholder="사실 왕실의 숨겨진 후손..." rows={2} className={inputCls + ' resize-none'} />
        </div>
      </div>

      {/* 메모 */}
      <div className={sectionCls}>
        <p className={sectionTitleCls}>작가 메모</p>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="시즌 2에서 성격 변화 예정..." rows={2} className={inputCls + ' resize-none'} />
      </div>

      <div className="flex gap-2 pt-2">
        <button
          onClick={handleSubmit}
          className="flex-1 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg transition font-medium text-sm"
        >
          {character ? '수정' : '추가'}
        </button>
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 rounded-lg transition font-medium text-sm"
        >
          취소
        </button>
      </div>
    </div>
  );
}

// World Rule Form Component
function WorldRuleFormContent({
  worldRule,
  onSubmit,
  onCancel,
}: {
  worldRule: WorldRule | null;
  onSubmit: (category: string, title: string, ruleText: string) => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState(worldRule?.category || 'magic_system');
  const [title, setTitle] = useState(worldRule?.title || '');
  const [ruleText, setRuleText] = useState('');

  const categories = ['magic_system', 'geography', 'history', 'culture', 'technology', 'other'];

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">카테고리</label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">제목 (선택)</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="규칙 제목"
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">규칙</label>
        <textarea
          value={ruleText}
          onChange={(e) => setRuleText(e.target.value)}
          placeholder="규칙 설명을 입력해주세요"
          rows={4}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 resize-none"
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onSubmit(category, title, ruleText)}
          className="flex-1 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg transition font-medium"
        >
          {worldRule ? '수정' : '추가'}
        </button>
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 rounded-lg transition font-medium"
        >
          취소
        </button>
      </div>
    </div>
  );
}
