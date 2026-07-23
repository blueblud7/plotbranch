'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { chaptersApi } from '@/lib/api-client';

interface SceneMeta {
  pov?: string;
  location?: string;
  time_setting?: string;
  tone?: string;
  status?: 'draft' | 'revision' | 'done';
}

interface SceneMetaBarProps {
  chapterId: string;
  initialMeta?: SceneMeta | null;
}

const STATUS_OPTIONS = [
  { value: 'draft', label: '초고', color: 'text-gray-500 dark:text-gray-400' },
  { value: 'revision', label: '수정 중', color: 'text-yellow-600 dark:text-yellow-400' },
  { value: 'done', label: '완료', color: 'text-green-600 dark:text-green-400' },
];

const TONE_OPTIONS = ['긴장감', '낭만', '유머', '공포', '슬픔', '희망', '분노', '평온'];

export default function SceneMetaBar({ chapterId, initialMeta }: SceneMetaBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [meta, setMeta] = useState<SceneMeta>(initialMeta || { status: 'draft' });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setMeta(initialMeta || { status: 'draft' });
  }, [chapterId, initialMeta]);

  const saveMeta = async (updated: SceneMeta) => {
    setIsSaving(true);
    try {
      await chaptersApi.updateChapter(chapterId, { scene_meta: updated });
    } catch {
      // silent fail — non-critical
    } finally {
      setIsSaving(false);
    }
  };

  const update = (key: keyof SceneMeta, value: string) => {
    const updated = { ...meta, [key]: value };
    setMeta(updated);
    saveMeta(updated);
  };

  const statusOption = STATUS_OPTIONS.find((s) => s.value === (meta.status || 'draft'))!;

  return (
    <div className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
      {/* Collapsed bar: summary row */}
      <button
        className="w-full flex items-center gap-3 px-4 py-1.5 text-xs text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition"
        onClick={() => setIsOpen((v) => !v)}
      >
        <span className={`font-medium ${statusOption.color}`}>{statusOption.label}</span>
        {meta.pov && <span>👤 {meta.pov}</span>}
        {meta.location && <span>📍 {meta.location}</span>}
        {meta.time_setting && <span>🕐 {meta.time_setting}</span>}
        {meta.tone && <span>🎭 {meta.tone}</span>}
        {!meta.pov && !meta.location && !meta.time_setting && !meta.tone && (
          <span className="text-gray-400 dark:text-gray-500">씬 메타데이터 설정...</span>
        )}
        <span className="ml-auto flex items-center gap-1">
          {isSaving && <span className="text-accent-400">저장 중</span>}
          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {/* Expanded panel */}
      {isOpen && (
        <div className="px-4 py-3 grid grid-cols-2 gap-3 border-t border-gray-200 dark:border-gray-700">
          {/* Status */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">상태</label>
            <div className="flex gap-1">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s.value}
                  onClick={() => update('status', s.value)}
                  className={`text-xs px-2 py-1 rounded transition ${
                    meta.status === s.value
                      ? 'bg-accent-100 dark:bg-accent-900/40 text-accent-700 dark:text-accent-300 font-medium'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tone */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">감정 톤</label>
            <select
              value={meta.tone || ''}
              onChange={(e) => update('tone', e.target.value)}
              className="text-xs px-2 py-1 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-accent-400"
            >
              <option value="">선택...</option>
              {TONE_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* POV */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">POV 캐릭터</label>
            <input
              type="text"
              value={meta.pov || ''}
              onChange={(e) => update('pov', e.target.value)}
              placeholder="예: 김민준"
              className="text-xs px-2 py-1 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-400"
            />
          </div>

          {/* Location */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">장소</label>
            <input
              type="text"
              value={meta.location || ''}
              onChange={(e) => update('location', e.target.value)}
              placeholder="예: 왕궁 정원"
              className="text-xs px-2 py-1 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-400"
            />
          </div>

          {/* Time Setting */}
          <div className="flex flex-col gap-1 col-span-2">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">시간대</label>
            <input
              type="text"
              value={meta.time_setting || ''}
              onChange={(e) => update('time_setting', e.target.value)}
              placeholder="예: 3일 후, 새벽"
              className="text-xs px-2 py-1 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-400"
            />
          </div>
        </div>
      )}
    </div>
  );
}
