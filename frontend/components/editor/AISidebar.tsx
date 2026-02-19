'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle, Info, Zap, Plus, Trash2, Edit2, Download } from 'lucide-react';
import { aiApi, charactersApi, worldRulesApi, snapshotsApi, aiChecksApi } from '@/lib/api-client';
import { toast } from 'sonner';
import Modal from '@/components/ui/Modal';

interface AICheck {
  id: string;
  check_type: string;
  severity: 'error' | 'warning' | 'info';
  entity_name: string;
  description: string;
  resolved: boolean;
}

interface Character {
  id: string;
  name: string;
  aliases?: string;
  profile_json: Record<string, any>;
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
  onChapterRestore?: () => void;
}

export default function AISidebar({ projectId, chapterId, chapterContent = '', onChapterRestore }: AISidebarProps) {
  const [activeTab, setActiveTab] = useState<'ai' | 'settings' | 'history'>('ai');
  const [isChecking, setIsChecking] = useState(false);

  // AI Tab State
  const [aiChecks, setAIChecks] = useState<AICheck[]>([]);
  const [savedChecks, setSavedChecks] = useState<AICheck[]>([]);
  const [showResolvedChecks, setShowResolvedChecks] = useState(false);

  // Settings Tab State
  const [characters, setCharacters] = useState<Character[]>([]);
  const [worldRules, setWorldRules] = useState<WorldRule[]>([]);
  const [showCharacterModal, setShowCharacterModal] = useState(false);
  const [showWorldRuleModal, setShowWorldRuleModal] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);
  const [editingWorldRule, setEditingWorldRule] = useState<WorldRule | null>(null);
  const [isLoadingSettings, setIsLoadingSettings] = useState(false);

  // History Tab State
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);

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

  const handleCreateCharacter = async (name: string) => {
    if (!name.trim()) {
      toast.error('캐릭터 이름을 입력해주세요');
      return;
    }

    try {
      await charactersApi.createCharacter({
        project_id: projectId,
        name,
        profile_json: {},
      });
      toast.success('캐릭터가 추가되었습니다');
      loadCharacters();
      setShowCharacterModal(false);
    } catch (error) {
      console.error('Failed to create character:', error);
      toast.error('캐릭터 추가에 실패했습니다');
    }
  };

  const handleUpdateCharacter = async (characterId: string, name: string) => {
    if (!name.trim()) {
      toast.error('캐릭터 이름을 입력해주세요');
      return;
    }

    try {
      await charactersApi.updateCharacter(characterId, { name });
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
        return <AlertCircle className="text-red-600" size={18} />;
      case 'warning':
        return <AlertCircle className="text-yellow-600" size={18} />;
      case 'info':
        return <Info className="text-blue-600" size={18} />;
      default:
        return null;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="w-80 bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('ai')}
          className={`flex-1 py-3 px-4 text-sm font-medium border-b-2 transition ${
            activeTab === 'ai'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          🤖 AI
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex-1 py-3 px-4 text-sm font-medium border-b-2 transition ${
            activeTab === 'settings'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          ⚙️ 설정
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-3 px-4 text-sm font-medium border-b-2 transition ${
            activeTab === 'history'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          📜 히스토리
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* ===== AI Tab ===== */}
        {activeTab === 'ai' && (
          <div className="p-4 space-y-4">
            {/* Check Button */}
            <button
              onClick={handleRunAICheck}
              disabled={!chapterId || isChecking}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium"
            >
              <Zap size={18} />
              {isChecking ? '검사 중...' : '정합성 체크'}
            </button>

            {/* Current Checks */}
            {aiChecks.length > 0 && (
              <div className="pt-2 border-t border-gray-200">
                <p className="text-xs font-medium text-gray-600 mb-2">현재 검사 결과</p>
                <div className="space-y-2">
                  {aiChecks.map((check) => (
                    <div key={check.id} className="p-3 border border-gray-200 rounded-lg bg-blue-50">
                      <div className="flex items-start gap-2 mb-2">
                        {getSeverityIcon(check.severity)}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm text-gray-900 truncate">
                            {check.entity_name}
                          </p>
                          <p className="text-xs text-gray-600 mt-1">
                            {check.check_type.replace(/_/g, ' ')}
                          </p>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700">
                        {check.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Saved Checks Section */}
            <div className="pt-2 border-t border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-gray-600">이전 검사 결과</p>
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
                  <span className="text-gray-600">해결된 항목</span>
                </label>
              </div>

              {savedChecks.length === 0 ? (
                <p className="text-xs text-gray-500">저장된 검사가 없습니다</p>
              ) : (
                <div className="space-y-2">
                  {savedChecks.map((check) => (
                    <div key={check.id} className="p-2 border border-gray-200 rounded-lg">
                      <div className="flex items-start gap-2">
                        {getSeverityIcon(check.severity)}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-xs text-gray-900 truncate">
                            {check.entity_name}
                          </p>
                          <p className="text-xs text-gray-700 mt-1 line-clamp-2">
                            {check.description}
                          </p>
                        </div>
                      </div>
                      {!check.resolved && (
                        <button
                          onClick={() => handleMarkResolved(check.id)}
                          className="mt-2 w-full text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded transition"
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
              <h3 className="font-medium text-gray-900 mb-3">캐릭터 설정</h3>
              {isLoadingSettings ? (
                <p className="text-sm text-gray-500">로딩 중...</p>
              ) : characters.length === 0 ? (
                <p className="text-sm text-gray-600 mb-3">아직 등록된 캐릭터가 없습니다</p>
              ) : (
                <div className="space-y-2 mb-3">
                  {characters.map((char) => (
                    <div key={char.id} className="p-3 border border-gray-200 rounded-lg flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-gray-900">{char.name}</p>
                        {char.aliases && <p className="text-xs text-gray-600">{char.aliases}</p>}
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setEditingCharacter(char);
                            setShowCharacterModal(true);
                          }}
                          className="p-1 text-gray-600 hover:text-blue-600 transition"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteCharacter(char.id)}
                          className="p-1 text-gray-600 hover:text-red-600 transition"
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
                  setEditingCharacter(null);
                  setShowCharacterModal(true);
                }}
                className="w-full px-3 py-2 text-sm bg-blue-100 hover:bg-blue-200 text-blue-600 rounded-lg transition font-medium flex items-center justify-center gap-2"
              >
                <Plus size={16} />
                캐릭터 추가
              </button>
            </div>

            {/* World Rules Section */}
            <div className="border-t border-gray-200 pt-4">
              <h3 className="font-medium text-gray-900 mb-3">세계관 규칙</h3>
              {worldRules.length === 0 ? (
                <p className="text-sm text-gray-600 mb-3">아직 등록된 규칙이 없습니다</p>
              ) : (
                <div className="space-y-2 mb-3">
                  {worldRules.map((rule) => (
                    <div key={rule.id} className="p-3 border border-gray-200 rounded-lg flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-gray-900">{rule.title || rule.category}</p>
                        <p className="text-xs text-gray-600">{rule.category}</p>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setEditingWorldRule(rule);
                            setShowWorldRuleModal(true);
                          }}
                          className="p-1 text-gray-600 hover:text-blue-600 transition"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteWorldRule(rule.id)}
                          className="p-1 text-gray-600 hover:text-red-600 transition"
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
                className="w-full px-3 py-2 text-sm bg-blue-100 hover:bg-blue-200 text-blue-600 rounded-lg transition font-medium flex items-center justify-center gap-2"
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
              <div className="text-center py-8 text-gray-500">
                <p className="text-sm">챕터를 선택해주세요</p>
              </div>
            ) : (
              <>
                <button
                  onClick={handleCreateSnapshot}
                  className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium"
                >
                  <Plus size={18} />
                  수동 스냅샷 생성
                </button>

                {isLoadingSnapshots ? (
                  <p className="text-center py-4 text-gray-500">로딩 중...</p>
                ) : snapshots.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p className="text-sm">히스토리가 없습니다</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {snapshots.map((snapshot) => (
                      <div key={snapshot.id} className="p-3 border border-gray-200 rounded-lg">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-gray-900">
                              {snapshot.trigger_type === 'manual' ? '수동' : '자동'} 스냅샷
                            </p>
                            <p className="text-xs text-gray-600">{formatDate(snapshot.created_at)}</p>
                            {snapshot.word_count && (
                              <p className="text-xs text-gray-600">{snapshot.word_count.toLocaleString()} 단어</p>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => handleRestoreSnapshot(snapshot.id)}
                          className="w-full text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded transition flex items-center justify-center gap-1"
                        >
                          <Download size={14} />
                          복원
                        </button>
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
          onSubmit={(name) => {
            if (editingCharacter) {
              handleUpdateCharacter(editingCharacter.id, name);
            } else {
              handleCreateCharacter(name);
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
      <div className="border-t border-gray-200 p-3 text-xs text-gray-500 text-center">
        💡 AI 기능은 Claude 기반입니다
      </div>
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
  onSubmit: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(character?.name || '');

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-900 mb-1">이름</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="캐릭터 이름"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onSubmit(name)}
          className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition font-medium"
        >
          {character ? '수정' : '추가'}
        </button>
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg transition font-medium"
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
        <label className="block text-sm font-medium text-gray-900 mb-1">카테고리</label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-900 mb-1">제목 (선택)</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="규칙 제목"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-900 mb-1">규칙</label>
        <textarea
          value={ruleText}
          onChange={(e) => setRuleText(e.target.value)}
          placeholder="규칙 설명을 입력해주세요"
          rows={4}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onSubmit(category, title, ruleText)}
          className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition font-medium"
        >
          {worldRule ? '수정' : '추가'}
        </button>
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg transition font-medium"
        >
          취소
        </button>
      </div>
    </div>
  );
}
