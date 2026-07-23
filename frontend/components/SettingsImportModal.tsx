'use client';

import { useRef, useState } from 'react';
import { charactersApi, worldRulesApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { Upload, X, Check, Loader2, User, Globe } from 'lucide-react';

interface ImportCharacter {
  name: string;
  profile_json: Record<string, any>;
}

interface ImportWorldRule {
  category: string;
  title: string;
  rule_text: string;
}

interface ParsedSettings {
  characters: ImportCharacter[];
  worldRules: ImportWorldRule[];
}

function parseSettingsJson(json: any): ParsedSettings {
  const characters: ImportCharacter[] = [];
  const worldRules: ImportWorldRule[] = [];

  // Parse characters
  if (json.characters && typeof json.characters === 'object') {
    for (const [, group] of Object.entries(json.characters)) {
      if (typeof group !== 'object' || group === null) continue;
      for (const [name, data] of Object.entries(group as Record<string, any>)) {
        if (typeof data !== 'object' || data === null) continue;
        characters.push({ name, profile_json: data });
      }
    }
  }

  // Parse worldbuilding
  if (json.worldbuilding && typeof json.worldbuilding === 'object') {
    for (const [title, data] of Object.entries(json.worldbuilding)) {
      if (typeof data !== 'object' || data === null) continue;
      worldRules.push({
        category: 'worldbuilding',
        title,
        rule_text: JSON.stringify(data, null, 2),
      });
    }
  }

  // Parse writing_style as a world rule
  if (json.writing_style && typeof json.writing_style === 'object') {
    worldRules.push({
      category: 'writing_style',
      title: '문체 가이드',
      rule_text: JSON.stringify(json.writing_style, null, 2),
    });
  }

  return { characters, worldRules };
}

interface SettingsImportModalProps {
  projectId: string;
  projectTitle: string;
  onClose: () => void;
}

export default function SettingsImportModal({ projectId, projectTitle, onClose }: SettingsImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedSettings | null>(null);
  const [fileName, setFileName] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string);
        const result = parseSettingsJson(json);
        if (result.characters.length === 0 && result.worldRules.length === 0) {
          setError('임포트할 데이터를 찾을 수 없습니다. characters 또는 worldbuilding 키가 필요합니다.');
          setParsed(null);
        } else {
          setParsed(result);
        }
      } catch {
        setError('JSON 파싱에 실패했습니다. 올바른 JSON 파일인지 확인해주세요.');
        setParsed(null);
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!parsed) return;
    setIsImporting(true);

    const total = parsed.characters.length + parsed.worldRules.length;
    let done = 0;
    setProgress({ done, total });

    const errors: string[] = [];

    for (const char of parsed.characters) {
      try {
        await charactersApi.createCharacter({
          project_id: projectId,
          name: char.name,
          profile_json: char.profile_json,
        });
      } catch {
        errors.push(`캐릭터 "${char.name}" 생성 실패`);
      }
      done++;
      setProgress({ done, total });
    }

    for (const rule of parsed.worldRules) {
      try {
        await worldRulesApi.createWorldRule({
          project_id: projectId,
          category: rule.category,
          title: rule.title,
          rule_text: rule.rule_text,
        });
      } catch {
        errors.push(`세계관 규칙 "${rule.title}" 생성 실패`);
      }
      done++;
      setProgress({ done, total });
    }

    setIsImporting(false);

    if (errors.length > 0) {
      toast.warning(`임포트 완료 (${errors.length}개 실패): ${errors.join(', ')}`);
    } else {
      toast.success(`${total}개 항목을 성공적으로 임포트했습니다.`);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">설정집 임포트</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{projectTitle}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* File upload */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-accent-400 dark:hover:border-accent-500 rounded-xl py-8 flex flex-col items-center gap-2 text-gray-400 dark:text-gray-500 hover:text-accent-500 transition"
            >
              <Upload size={24} />
              <span className="text-sm font-medium">
                {fileName ? fileName : 'JSON 설정집 파일 선택'}
              </span>
              <span className="text-xs">characters, worldbuilding 키를 포함한 JSON</span>
            </button>
          </div>

          {/* Error */}
          {error && (
            <p className="text-sm text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          {/* Preview */}
          {parsed && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">임포트 미리보기</p>

              {parsed.characters.length > 0 && (
                <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 mb-2">
                    <User size={12} />
                    캐릭터 {parsed.characters.length}명
                  </div>
                  {parsed.characters.map((c) => (
                    <div key={c.name} className="flex items-center gap-2">
                      <Check size={11} className="text-amber-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">
                        {c.name}
                        {c.profile_json['종'] && (
                          <span className="text-gray-400 dark:text-gray-500 ml-1">— {c.profile_json['종']}</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {parsed.worldRules.length > 0 && (
                <div className="bg-teal-50 dark:bg-teal-900/20 rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-300 mb-2">
                    <Globe size={12} />
                    세계관 규칙 {parsed.worldRules.length}개
                  </div>
                  {parsed.worldRules.map((r) => (
                    <div key={r.title} className="flex items-center gap-2">
                      <Check size={11} className="text-teal-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">
                        {r.title}
                        <span className="text-gray-400 dark:text-gray-500 ml-1">({r.category})</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Progress */}
          {progress && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>임포트 중...</span>
                <span>{progress.done} / {progress.total}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
                <div
                  className="bg-accent-500 h-1.5 rounded-full transition-all"
                  style={{ width: `${(progress.done / progress.total) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
          >
            취소
          </button>
          <button
            onClick={handleImport}
            disabled={!parsed || isImporting}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-accent-600 hover:bg-accent-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition"
          >
            {isImporting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {isImporting ? '임포트 중...' : `임포트 시작`}
          </button>
        </div>
      </div>
    </div>
  );
}
