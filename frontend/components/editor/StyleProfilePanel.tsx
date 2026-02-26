'use client';

import { useState } from 'react';
import { aiChatApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { Brain } from 'lucide-react';

interface StyleProfile {
  pov?: string;
  sentence_style?: string;
  tone?: string;
  summary?: string;
  error?: string;
}

interface StyleProfilePanelProps {
  projectId: string;
}

export default function StyleProfilePanel({ projectId }: StyleProfilePanelProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [profile, setProfile] = useState<StyleProfile | null>(null);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const response = await aiChatApi.analyzeStyle(projectId);
      const data = response.data as StyleProfile;

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setProfile(data);
      toast.success('문체 분석 완료! 이후 AI 응답에 자동 반영됩니다.');
    } catch (error) {
      console.error('Style analysis error:', error);
      toast.error('문체 분석 중 오류가 발생했습니다');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-600 dark:text-gray-400">
        기존 챕터 텍스트를 분석해 문체 프로필을 저장합니다. 이후 모든 AI 응답에 자동으로 반영됩니다.
      </p>

      <button
        onClick={handleAnalyze}
        disabled={isAnalyzing}
        className="w-full px-4 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg flex items-center justify-center gap-2 transition font-medium text-sm"
      >
        <Brain size={16} />
        {isAnalyzing ? '분석 중...' : '문체 분석 시작'}
      </button>

      {profile && !profile.error && (
        <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-lg p-3 space-y-2">
          <p className="text-xs font-medium text-purple-800 dark:text-purple-300">분석 결과 (저장됨)</p>
          <div className="space-y-1">
            {profile.pov && (
              <div className="flex gap-2">
                <span className="text-xs text-purple-600 dark:text-purple-400 w-16 shrink-0">시점</span>
                <span className="text-xs text-gray-800 dark:text-gray-200">{profile.pov}</span>
              </div>
            )}
            {profile.sentence_style && (
              <div className="flex gap-2">
                <span className="text-xs text-purple-600 dark:text-purple-400 w-16 shrink-0">문장</span>
                <span className="text-xs text-gray-800 dark:text-gray-200">{profile.sentence_style}</span>
              </div>
            )}
            {profile.tone && (
              <div className="flex gap-2">
                <span className="text-xs text-purple-600 dark:text-purple-400 w-16 shrink-0">어조</span>
                <span className="text-xs text-gray-800 dark:text-gray-200">{profile.tone}</span>
              </div>
            )}
            {profile.summary && (
              <div className="mt-2 pt-2 border-t border-purple-200 dark:border-purple-700">
                <p className="text-xs text-gray-700 dark:text-gray-300 italic">{profile.summary}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
