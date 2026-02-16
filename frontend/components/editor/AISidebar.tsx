'use client';

import { useState } from 'react';
import { AlertCircle, CheckCircle, Info, Zap } from 'lucide-react';
import { aiApi } from '@/lib/api-client';
import { toast } from 'sonner';

interface AICheck {
  id: string;
  check_type: string;
  severity: 'error' | 'warning' | 'info';
  entity_name: string;
  description: string;
  resolved: boolean;
}

interface AISidebarProps {
  projectId: string;
  chapterId?: string;
  chapterContent?: string;
  characters?: any[];
  worldRules?: any[];
}

export default function AISidebar({ projectId, chapterId, chapterContent = '', characters = [], worldRules = [] }: AISidebarProps) {
  const [aiChecks, setAIChecks] = useState<AICheck[]>([]);
  const [activeTab, setActiveTab] = useState<'ai' | 'settings' | 'history'>('ai');
  const [isChecking, setIsChecking] = useState(false);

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
        characters,
        world_rules: worldRules,
      });
      setAIChecks(response.data.checks || []);
      toast.success('정합성 체크 완료');
    } catch (error) {
      console.error('AI check failed:', error);
      toast.error('정합성 체크 중 오류가 발생했습니다');
      setAIChecks([]);
    } finally {
      setIsChecking(false);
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

            {/* Checks List */}
            {aiChecks.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p className="text-sm">아직 검사가 없습니다</p>
                <p className="text-xs mt-1">상단의 버튼으로 검사를 시작하세요</p>
              </div>
            ) : (
              <div className="space-y-3">
                {aiChecks.map((check) => (
                  <div
                    key={check.id}
                    className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                  >
                    <div className="flex items-start gap-2 mb-2">
                      {getSeverityIcon(check.severity)}
                      <div>
                        <p className="font-medium text-sm text-gray-900">
                          {check.entity_name}
                        </p>
                        <p className="text-xs text-gray-600 mt-1">
                          {check.check_type.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm text-gray-700 mb-2">
                      {check.description}
                    </p>
                    <div className="flex gap-2">
                      <button className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded transition">
                        해결 방안
                      </button>
                      <button className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded transition">
                        무시
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="p-4 space-y-4">
            <div>
              <h3 className="font-medium text-gray-900 mb-2">캐릭터 설정</h3>
              <p className="text-sm text-gray-600 mb-3">
                아직 등록된 캐릭터가 없습니다
              </p>
              <button className="w-full px-3 py-2 text-sm bg-blue-100 hover:bg-blue-200 text-blue-600 rounded-lg transition">
                + 캐릭터 추가
              </button>
            </div>

            <div className="border-t border-gray-200 pt-4">
              <h3 className="font-medium text-gray-900 mb-2">세계관 규칙</h3>
              <p className="text-sm text-gray-600 mb-3">
                아직 등록된 규칙이 없습니다
              </p>
              <button className="w-full px-3 py-2 text-sm bg-blue-100 hover:bg-blue-200 text-blue-600 rounded-lg transition">
                + 규칙 추가
              </button>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="p-4 text-center py-8 text-gray-500">
            <p className="text-sm">히스토리가 없습니다</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-gray-200 p-3 text-xs text-gray-500 text-center">
        💡 AI 기능은 개발 중입니다
      </div>
    </div>
  );
}
