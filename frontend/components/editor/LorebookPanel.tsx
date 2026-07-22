'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BookMarked, Pin, PinOff, User, Globe, FlaskConical, Loader2, Check, X } from 'lucide-react';
import { lorebookApi, type LoreEntry, type LoreEntityConfig, type LorePreview } from '@/lib/api-client';
import { toast } from 'sonner';

interface LorebookPanelProps {
  projectId: string;
  /** 현재 챕터 평문 — '현재 챕터로 테스트' 버튼에 사용 */
  chapterContent?: string;
}

export default function LorebookPanel({ projectId, chapterContent = '' }: LorebookPanelProps) {
  const [entries, setEntries] = useState<LoreEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const touchedAlways = useRef<Set<string>>(new Set());
  const touchedKw = useRef<Set<string>>(new Set());
  const saveTimer = useRef<NodeJS.Timeout | null>(null);

  const [testText, setTestText] = useState('');
  const [preview, setPreview] = useState<LorePreview | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoaded(false);
      try {
        const res = await lorebookApi.list(projectId);
        if (cancelled) return;
        touchedAlways.current.clear();
        touchedKw.current.clear();
        setEntries(res.data.entries || []);
      } catch {
        if (!cancelled) setEntries([]);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  const scheduleSave = useCallback((next: LoreEntry[]) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const entities: Record<string, LoreEntityConfig> = {};
      for (const e of next) {
        entities[e.id] = {
          // 사용자가 토글하지 않았으면 null → 백엔드가 역할 기반 기본값 유지
          always_on: touchedAlways.current.has(e.id) ? e.always_on : null,
          keywords: touchedKw.current.has(e.id) ? e.keywords : null,
          enabled: e.enabled,
        };
      }
      try {
        await lorebookApi.saveConfig(projectId, entities);
      } catch {
        toast.error('설정집 저장 실패');
      }
    }, 700);
  }, [projectId]);

  const update = (id: string, patch: Partial<LoreEntry>, opts?: { always?: boolean; kw?: boolean }) => {
    if (opts?.always) touchedAlways.current.add(id);
    if (opts?.kw) touchedKw.current.add(id);
    setEntries((prev) => {
      const next = prev.map((e) => (e.id === id ? { ...e, ...patch } : e));
      scheduleSave(next);
      return next;
    });
  };

  const runTest = useCallback(async (text: string) => {
    if (!text.trim()) { setPreview(null); return; }
    setIsTesting(true);
    try {
      const res = await lorebookApi.preview(projectId, text);
      setPreview(res.data);
    } catch {
      toast.error('테스트 실패');
    } finally {
      setIsTesting(false);
    }
  }, [projectId]);

  const alwaysCount = entries.filter((e) => e.always_on).length;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-start gap-2">
        <BookMarked size={16} className="text-violet-500 mt-0.5 shrink-0" />
        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
          씬에 <b>등장하는 항목만</b> AI에 주입해 일관성↑·토큰↓. <Pin size={11} className="inline" /> 고정은 항상 주입,
          나머지는 <b>키워드</b>가 본문에 나올 때만 주입됩니다.
        </p>
      </div>
      <p className="text-[11px] text-gray-400 dark:text-gray-500">
        {entries.length}개 항목 · 고정 {alwaysCount}개
      </p>

      {/* 트리거 테스트 */}
      <div className="border border-violet-200 dark:border-violet-800 rounded-lg p-2.5 bg-violet-50/40 dark:bg-violet-900/10 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-violet-700 dark:text-violet-300">
          <FlaskConical size={13} /> 트리거 테스트
        </div>
        <textarea
          value={testText}
          onChange={(e) => setTestText(e.target.value)}
          placeholder="지문/대사를 붙여넣고 어떤 설정이 주입되는지 확인"
          rows={2}
          className="w-full text-xs px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 resize-none focus:outline-none focus:ring-1 focus:ring-violet-400"
        />
        <div className="flex gap-1.5">
          <button
            onClick={() => runTest(testText)} disabled={isTesting}
            className="flex-1 px-2 py-1.5 text-xs bg-violet-600 hover:bg-violet-700 disabled:bg-gray-400 text-white rounded flex items-center justify-center gap-1.5"
          >
            {isTesting ? <Loader2 size={12} className="animate-spin" /> : <FlaskConical size={12} />} 테스트
          </button>
          {chapterContent && (
            <button
              onClick={() => { setTestText(chapterContent.slice(0, 1500)); runTest(chapterContent.slice(0, 1500)); }}
              disabled={isTesting}
              className="px-2 py-1.5 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded"
            >현재 챕터로</button>
          )}
        </div>
        {preview && (
          <div className="space-y-1.5 pt-1">
            <div className="flex flex-wrap gap-1">
              <span className="text-[11px] text-green-600 dark:text-green-400 font-medium mr-1">주입:</span>
              {preview.included.length === 0 && <span className="text-[11px] text-gray-400">없음</span>}
              {preview.included.map((it) => (
                <span key={it.id} className="text-[11px] px-1.5 py-0.5 rounded bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300">
                  {it.always_on ? <Pin size={9} className="inline mr-0.5" /> : null}{it.name}
                  {!it.always_on && it.matched_keywords.length > 0 && <span className="opacity-60"> ·{it.matched_keywords[0]}</span>}
                </span>
              ))}
            </div>
            {preview.skipped.length > 0 && (
              <div className="flex flex-wrap gap-1">
                <span className="text-[11px] text-gray-400 font-medium mr-1">제외:</span>
                {preview.skipped.map((it) => (
                  <span key={it.id} className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{it.name}</span>
                ))}
              </div>
            )}
            <p className="text-[10px] text-gray-400">주입 분량 {preview.used_chars.toLocaleString()} / {preview.budget_chars.toLocaleString()}자</p>
          </div>
        )}
      </div>

      {/* 항목 목록 */}
      {!loaded ? (
        <p className="text-xs text-gray-500 dark:text-gray-400">로딩 중...</p>
      ) : entries.length === 0 ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 py-4 text-center">
          캐릭터나 세계관 규칙을 먼저 등록하면 여기에 나타납니다.
        </p>
      ) : (
        <div className="space-y-2">
          {entries.map((e) => (
            <LoreCard key={e.id} entry={e} onUpdate={update} />
          ))}
        </div>
      )}
    </div>
  );
}

function LoreCard({
  entry,
  onUpdate,
}: {
  entry: LoreEntry;
  onUpdate: (id: string, patch: Partial<LoreEntry>, opts?: { always?: boolean; kw?: boolean }) => void;
}) {
  const [kwText, setKwText] = useState(entry.keywords.join(', '));
  const isChar = entry.kind === 'character';

  useEffect(() => { setKwText(entry.keywords.join(', ')); }, [entry.keywords.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const commitKw = () => {
    const arr = kwText.split(',').map((s) => s.trim()).filter(Boolean);
    onUpdate(entry.id, { keywords: arr }, { kw: true });
  };

  return (
    <div className={`border rounded-lg p-2 bg-white dark:bg-gray-800/50 ${entry.enabled ? 'border-gray-200 dark:border-gray-700' : 'border-gray-100 dark:border-gray-800 opacity-50'}`}>
      <div className="flex items-center gap-1.5">
        {isChar ? <User size={13} className="text-violet-500 shrink-0" /> : <Globe size={13} className="text-emerald-500 shrink-0" />}
        <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{entry.name}</span>
        {entry.role && <span className="text-[11px] text-gray-400 shrink-0">{entry.role}</span>}

        <div className="ml-auto flex items-center gap-1 shrink-0">
          <button
            onClick={() => onUpdate(entry.id, { always_on: !entry.always_on }, { always: true })}
            title={entry.always_on ? '항상 주입 (해제하려면 클릭)' : '키워드 있을 때만 (고정하려면 클릭)'}
            className={`p-1 rounded ${entry.always_on ? 'text-violet-600 dark:text-violet-400 bg-violet-100 dark:bg-violet-900/40' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
          >
            {entry.always_on ? <Pin size={13} /> : <PinOff size={13} />}
          </button>
          <button
            onClick={() => onUpdate(entry.id, { enabled: !entry.enabled })}
            title={entry.enabled ? '사용 중 (끄려면 클릭)' : '꺼짐 (켜려면 클릭)'}
            className={`p-1 rounded ${entry.enabled ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`}
          >
            {entry.enabled ? <Check size={13} /> : <X size={13} />}
          </button>
        </div>
      </div>

      {!entry.always_on && (
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="text-[10px] text-gray-400 shrink-0">키워드</span>
          <input
            value={kwText}
            onChange={(e) => setKwText(e.target.value)}
            onBlur={commitKw}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); } }}
            placeholder="쉼표로 구분 (예: 이현, 검성)"
            className="flex-1 text-[11px] px-1.5 py-0.5 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-violet-400"
          />
          {entry.using_default_kw && <span className="text-[9px] text-gray-400 shrink-0">기본</span>}
        </div>
      )}
    </div>
  );
}
