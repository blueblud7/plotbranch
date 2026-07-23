'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Map, AlertTriangle, Users, Anchor, Sparkles, Loader2, Plus, Trash2,
  ChevronUp, ChevronDown, ShieldCheck, ShieldAlert, CheckCircle2, RefreshCw,
} from 'lucide-react';
import {
  storyGuardianApi,
  type PlanBeat, type DeviationResult, type CharacterDiagnostic,
  type CharacterArc, type Foreshadow,
} from '@/lib/api-client';
import { toast } from 'sonner';

interface StoryGuardianPanelProps {
  projectId: string;
  chapterId?: string;
}

type SubTab = 'plan' | 'deviation' | 'characters' | 'foreshadow';

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const SEV_CLS: Record<string, string> = {
  info: 'bg-accent-100 dark:bg-accent-900/40 text-accent-700 dark:text-accent-300',
  warning: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
  error: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
};

export default function StoryGuardianPanel({ projectId, chapterId }: StoryGuardianPanelProps) {
  const [tab, setTab] = useState<SubTab>('plan');

  const subTabs: { key: SubTab; label: string; icon: any }[] = [
    { key: 'plan', label: '계획', icon: Map },
    { key: 'deviation', label: '이탈', icon: AlertTriangle },
    { key: 'characters', label: '서사', icon: Users },
    { key: 'foreshadow', label: '복선', icon: Anchor },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Sub-tab bar */}
      <div className="flex border-b border-gray-200 dark:border-gray-700 shrink-0">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 py-2 text-xs font-medium flex items-center justify-center gap-1 transition border-b-2 ${
                active
                  ? 'border-accent-500 text-accent-600 dark:text-accent-400'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              <Icon size={13} />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'plan' && <PlanTab projectId={projectId} />}
        {tab === 'deviation' && <DeviationTab projectId={projectId} chapterId={chapterId} />}
        {tab === 'characters' && <CharactersTab projectId={projectId} />}
        {tab === 'foreshadow' && <ForeshadowTab projectId={projectId} />}
      </div>
    </div>
  );
}

/* ================================================================= A. 계획 */
const PLAN_STATUS: { value: PlanBeat['status']; label: string; cls: string }[] = [
  { value: 'planned', label: '계획', cls: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300' },
  { value: 'in_progress', label: '집필중', cls: 'bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-300' },
  { value: 'written', label: '작성됨', cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
  { value: 'done', label: '완료', cls: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300' },
];

function PlanTab({ projectId }: { projectId: string }) {
  const [beats, setBeats] = useState<PlanBeat[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showGen, setShowGen] = useState(false);
  const [gen, setGen] = useState({ count: 8, instruction: '', premise: '' });
  const [isGenerating, setIsGenerating] = useState(false);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);
  const skipSave = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoaded(false);
      try {
        const res = await storyGuardianApi.getPlan(projectId);
        if (cancelled) return;
        skipSave.current = true;
        setBeats((res.data.beats || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
      } catch {
        if (!cancelled) setBeats([]);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) { skipSave.current = false; return; }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await storyGuardianApi.savePlan(projectId, beats.map((b, i) => ({ ...b, order: i })));
      } catch {
        toast.error('계획 저장 실패');
      }
    }, 700);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [beats, loaded, projectId]);

  const patch = (id: string, p: Partial<PlanBeat>) =>
    setBeats((prev) => prev.map((b) => (b.id === id ? { ...b, ...p } : b)));
  const addBeat = () =>
    setBeats((prev) => [...prev, { id: newId(), act: '', title: '새 비트', summary: '', intent: '', character_goals: '', chapter_hint: '', status: 'planned', order: prev.length }]);
  const del = (id: string) => setBeats((prev) => prev.filter((b) => b.id !== id));
  const move = (id: string, dir: -1 | 1) =>
    setBeats((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= prev.length) return prev;
      const arr = prev.slice();
      const [it] = arr.splice(idx, 1);
      arr.splice(next, 0, it);
      return arr;
    });

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    try {
      const res = await storyGuardianApi.generatePlan({
        project_id: projectId,
        count: gen.count,
        instruction: gen.instruction || undefined,
        premise: gen.premise || undefined,
      });
      const generated = res.data.beats || [];
      setBeats((prev) => [...prev, ...generated.map((b, i) => ({ ...b, order: prev.length + i }))]);
      toast.success(`계획 비트 ${generated.length}개 생성됨`);
      setShowGen(false);
      setGen((g) => ({ ...g, instruction: '', premise: '' }));
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || '계획 생성 실패');
    } finally {
      setIsGenerating(false);
    }
  }, [projectId, gen]);

  return (
    <div className="p-4 space-y-3">
      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
        이야기 전체의 <b>계획된 뼈대</b>입니다. 이 기준선이 있어야 '이탈 검사'가 작동합니다.
      </p>

      {!showGen ? (
        <button
          onClick={() => setShowGen(true)}
          className="w-full px-3 py-2 text-sm bg-accent-100 dark:bg-accent-900/30 hover:bg-accent-200 dark:hover:bg-accent-900/50 text-accent-700 dark:text-accent-300 rounded-lg transition font-medium flex items-center justify-center gap-2"
        >
          <Sparkles size={15} /> AI로 줄거리 뼈대 생성
        </button>
      ) : (
        <div className="border border-accent-200 dark:border-accent-800 rounded-lg p-3 space-y-2 bg-accent-50/50 dark:bg-accent-900/10">
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 dark:text-gray-400">비트 수</label>
            <input
              type="number" min={3} max={20} value={gen.count}
              onChange={(e) => setGen((g) => ({ ...g, count: Math.max(3, Math.min(20, parseInt(e.target.value) || 8)) }))}
              className="w-16 text-xs px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            />
          </div>
          <textarea
            value={gen.premise} rows={2}
            onChange={(e) => setGen((g) => ({ ...g, premise: e.target.value }))}
            placeholder="작품 전제/시놉시스 (선택)"
            className="w-full text-xs px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 resize-none focus:outline-none focus:ring-1 focus:ring-accent-400"
          />
          <textarea
            value={gen.instruction} rows={2}
            onChange={(e) => setGen((g) => ({ ...g, instruction: e.target.value }))}
            placeholder="추가 지시 (예: 3막 구조로, 반전을 중반에)"
            className="w-full text-xs px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 resize-none focus:outline-none focus:ring-1 focus:ring-accent-400"
          />
          <div className="flex gap-1.5">
            <button
              onClick={handleGenerate} disabled={isGenerating}
              className="flex-1 px-3 py-1.5 text-xs bg-accent-600 hover:bg-accent-700 disabled:bg-gray-400 text-white rounded transition flex items-center justify-center gap-1.5 font-medium"
            >
              {isGenerating ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {isGenerating ? '생성 중...' : '생성 (기존에 추가)'}
            </button>
            <button
              onClick={() => setShowGen(false)} disabled={isGenerating}
              className="px-3 py-1.5 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded transition"
            >취소</button>
          </div>
        </div>
      )}

      {!loaded ? (
        <p className="text-xs text-gray-500 dark:text-gray-400">로딩 중...</p>
      ) : beats.length === 0 ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 py-4 text-center">
          계획 비트가 없습니다. AI로 생성하거나 직접 추가하세요.
        </p>
      ) : (
        <div className="space-y-2">
          {beats.map((b, i) => (
            <PlanBeatCard
              key={b.id} beat={b} index={i} isFirst={i === 0} isLast={i === beats.length - 1}
              onChange={(p) => patch(b.id, p)} onDelete={() => del(b.id)}
              onUp={() => move(b.id, -1)} onDown={() => move(b.id, 1)}
            />
          ))}
        </div>
      )}

      <button
        onClick={addBeat}
        className="w-full px-3 py-2 text-sm bg-accent-100 dark:bg-accent-900/30 hover:bg-accent-200 dark:hover:bg-accent-900/50 text-accent-600 dark:text-accent-400 rounded-lg transition font-medium flex items-center justify-center gap-2"
      >
        <Plus size={16} /> 비트 추가
      </button>
    </div>
  );
}

function PlanBeatCard({
  beat, index, isFirst, isLast, onChange, onDelete, onUp, onDown,
}: {
  beat: PlanBeat; index: number; isFirst: boolean; isLast: boolean;
  onChange: (p: Partial<PlanBeat>) => void; onDelete: () => void; onUp: () => void; onDown: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const status = beat.status || 'planned';
  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-2 bg-white dark:bg-gray-800/50">
      <div className="flex items-start gap-1.5">
        <span className="text-xs text-gray-400 dark:text-gray-500 mt-1.5 w-5 text-center font-mono shrink-0">{index + 1}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <input
              value={beat.act || ''} onChange={(e) => onChange({ act: e.target.value })}
              placeholder="막" className="w-14 text-[11px] px-1 py-0.5 border border-gray-200 dark:border-gray-600 rounded bg-gray-50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 shrink-0"
            />
            <input
              value={beat.title} onChange={(e) => onChange({ title: e.target.value })}
              placeholder="비트 제목"
              className="flex-1 text-sm font-medium px-1.5 py-0.5 border-0 bg-transparent text-gray-900 dark:text-gray-100 focus:outline-none focus:bg-gray-50 dark:focus:bg-gray-700 rounded"
            />
          </div>
          <div className="flex items-center gap-1 mt-1 px-1.5 flex-wrap">
            {PLAN_STATUS.map((s) => (
              <button
                key={s.value} onClick={() => onChange({ status: s.value })}
                className={`text-[11px] px-1.5 py-0.5 rounded transition ${status === s.value ? s.cls + ' font-medium' : 'text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
              >{s.label}</button>
            ))}
            {beat.chapter_hint && <span className="text-[11px] text-gray-400 ml-1">· {beat.chapter_hint}</span>}
            <button onClick={() => setExpanded((v) => !v)} className="ml-auto text-[11px] text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">
              {expanded ? '접기' : '자세히'}
            </button>
          </div>
          {expanded ? (
            <div className="mt-2 space-y-1.5 px-1.5 pb-1">
              <Labeled label="계획 요약">
                <textarea value={beat.summary || ''} onChange={(e) => onChange({ summary: e.target.value })} rows={2} placeholder="이 구간에서 일어나야 하는 일" className={fieldCls} />
              </Labeled>
              <Labeled label="작가 의도">
                <textarea value={beat.intent || ''} onChange={(e) => onChange({ intent: e.target.value })} rows={2} placeholder="이 비트가 왜 필요한가" className={fieldCls} />
              </Labeled>
              <Labeled label="캐릭터 목표">
                <textarea value={beat.character_goals || ''} onChange={(e) => onChange({ character_goals: e.target.value })} rows={2} placeholder="이 구간 인물들의 목표/변화" className={fieldCls} />
              </Labeled>
              <Labeled label="예상 챕터">
                <input value={beat.chapter_hint || ''} onChange={(e) => onChange({ chapter_hint: e.target.value })} placeholder="예: 3-5화" className={fieldCls} />
              </Labeled>
            </div>
          ) : beat.summary ? (
            <p className="text-xs text-gray-500 dark:text-gray-400 px-1.5 mt-0.5 line-clamp-2">{beat.summary}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-0.5 shrink-0">
          <button onClick={onUp} disabled={isFirst} className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-20"><ChevronUp size={14} /></button>
          <button onClick={onDown} disabled={isLast} className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-20"><ChevronDown size={14} /></button>
          <button onClick={onDelete} className="p-0.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400"><Trash2 size={13} /></button>
        </div>
      </div>
    </div>
  );
}

const fieldCls = 'w-full text-xs px-2 py-1 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 placeholder-gray-400 resize-none focus:outline-none focus:ring-1 focus:ring-accent-400';

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[11px] text-gray-500 dark:text-gray-400 block mb-0.5">{label}</label>
      {children}
    </div>
  );
}

/* ============================================================== B. 이탈 감지 */
function DeviationTab({ projectId, chapterId }: { projectId: string; chapterId?: string }) {
  const [result, setResult] = useState<DeviationResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const run = useCallback(async () => {
    if (!chapterId) return;
    setIsChecking(true);
    setResult(null);
    try {
      const res = await storyGuardianApi.detectDeviation(projectId, chapterId);
      setResult(res.data);
      if (res.data.aligned) toast.success('계획과 일치합니다');
      else toast(`이탈 ${res.data.deviations.length}건 감지`, { icon: '⚠️' });
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || '이탈 검사 실패');
    } finally {
      setIsChecking(false);
    }
  }, [projectId, chapterId]);

  if (!chapterId) {
    return <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">챕터를 선택해주세요</div>;
  }

  return (
    <div className="p-4 space-y-3">
      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
        현재 챕터가 <b>스토리 계획</b>에서 벗어났는지 검사합니다. (먼저 '계획' 탭에서 뼈대를 세우세요)
      </p>
      <button
        onClick={run} disabled={isChecking}
        className="w-full px-3 py-2 text-sm bg-amber-100 dark:bg-amber-900/30 hover:bg-amber-200 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 rounded-lg transition font-medium flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {isChecking ? <Loader2 size={15} className="animate-spin" /> : <AlertTriangle size={15} />}
        {isChecking ? '검사 중...' : '이 챕터 이탈 검사'}
      </button>

      {result && (
        <div className="space-y-2">
          {result.matched_beat && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              대응 비트: <b className="text-gray-700 dark:text-gray-200">{result.matched_beat}</b>
            </p>
          )}
          {result.aligned || result.deviations.length === 0 ? (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 text-sm">
              <CheckCircle2 size={18} /> 계획과 일치합니다. 스토리라인이 유지되고 있어요.
            </div>
          ) : (
            result.deviations.map((d, i) => (
              <div key={i} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-white dark:bg-gray-800/50 space-y-1.5">
                <span className={`inline-block text-[11px] px-1.5 py-0.5 rounded font-medium ${SEV_CLS[d.severity] || SEV_CLS.warning}`}>
                  {d.severity === 'error' ? '심각' : d.severity === 'warning' ? '주의' : '참고'}
                </span>
                {d.planned && <p className="text-xs text-gray-500 dark:text-gray-400"><b>계획:</b> {d.planned}</p>}
                {d.actual && <p className="text-xs text-gray-700 dark:text-gray-200"><b>실제:</b> {d.actual}</p>}
                {d.impact && <p className="text-xs text-amber-700 dark:text-amber-300"><b>영향:</b> {d.impact}</p>}
                {d.suggestion && <p className="text-xs text-accent-700 dark:text-accent-300"><b>제안:</b> {d.suggestion}</p>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================ C. 캐릭터 서사 */
function CharactersTab({ projectId }: { projectId: string }) {
  const [diags, setDiags] = useState<CharacterDiagnostic[]>([]);
  const [totalChapters, setTotalChapters] = useState(0);
  const [loading, setLoading] = useState(true);
  const [arcs, setArcs] = useState<Record<string, CharacterArc>>({});
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await storyGuardianApi.diagnose(projectId);
      setDiags(res.data.diagnostics || []);
      setTotalChapters(res.data.total_chapters || 0);
    } catch {
      setDiags([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  const genArc = async (characterId: string) => {
    setGeneratingId(characterId);
    try {
      const res = await storyGuardianApi.generateCharacterArc({ project_id: projectId, character_id: characterId });
      setArcs((prev) => ({ ...prev, [characterId]: res.data.arc }));
      setDiags((prev) => prev.map((d) => (d.character_id === characterId ? { ...d, has_arc: true } : d)));
      toast.success('서사 생성 완료');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || '서사 생성 실패');
    } finally {
      setGeneratingId(null);
    }
  };

  if (loading) return <div className="p-4 text-xs text-gray-500 dark:text-gray-400">진단 중...</div>;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {diags.length}명 · 분석된 챕터 {totalChapters}개
        </p>
        <button onClick={load} className="text-xs text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 flex items-center gap-1">
          <RefreshCw size={12} /> 새로고침
        </button>
      </div>
      {totalChapters === 0 && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400">
          챕터 다이제스트가 없어 등장/공백 진단이 제한됩니다. '추적' 탭에서 다이제스트를 먼저 생성하세요.
        </p>
      )}
      {diags.length === 0 ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 py-4 text-center">등록된 캐릭터가 없습니다.</p>
      ) : (
        diags.map((d) => (
          <div key={d.character_id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-white dark:bg-gray-800/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{d.name}</span>
                {d.role && <span className="text-[11px] text-gray-400 shrink-0">{d.role}</span>}
              </div>
              <span className="text-[11px] text-gray-400 shrink-0">등장 {d.appearances}회</span>
            </div>

            {d.issues.length > 0 && (
              <div className="space-y-1">
                {d.issues.map((iss, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-[11px]">
                    <ShieldAlert size={13} className={
                      iss.severity === 'warning' ? 'text-amber-500 shrink-0 mt-px'
                        : iss.severity === 'error' ? 'text-red-500 shrink-0 mt-px'
                          : 'text-gray-400 shrink-0 mt-px'
                    } />
                    <span className="text-gray-600 dark:text-gray-300">{iss.message}</span>
                  </div>
                ))}
              </div>
            )}
            {d.issues.length === 0 && (
              <div className="flex items-center gap-1.5 text-[11px] text-green-600 dark:text-green-400">
                <ShieldCheck size={13} /> 특이사항 없음
              </div>
            )}

            {arcs[d.character_id] && <ArcView arc={arcs[d.character_id]} />}

            <button
              onClick={() => genArc(d.character_id)} disabled={generatingId === d.character_id}
              className="w-full px-2 py-1.5 text-xs bg-accent-100 dark:bg-accent-900/30 hover:bg-accent-200 dark:hover:bg-accent-900/50 text-accent-700 dark:text-accent-300 rounded transition font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {generatingId === d.character_id ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
              {d.has_arc ? 'AI 서사 다시 생성' : 'AI 서사 생성'}
            </button>
          </div>
        ))
      )}
    </div>
  );
}

function ArcView({ arc }: { arc: CharacterArc }) {
  return (
    <div className="text-[11px] space-y-1 bg-gray-50 dark:bg-gray-900/40 rounded p-2 border border-gray-100 dark:border-gray-700">
      {arc.goal && <p><b className="text-gray-500 dark:text-gray-400">목표(want):</b> <span className="text-gray-700 dark:text-gray-200">{arc.goal}</span></p>}
      {arc.need && <p><b className="text-gray-500 dark:text-gray-400">필요(need):</b> <span className="text-gray-700 dark:text-gray-200">{arc.need}</span></p>}
      {arc.flaw && <p><b className="text-gray-500 dark:text-gray-400">결함:</b> <span className="text-gray-700 dark:text-gray-200">{arc.flaw}</span></p>}
      {arc.milestones?.length > 0 && (
        <div>
          <b className="text-gray-500 dark:text-gray-400">단계:</b>
          <ol className="list-decimal list-inside text-gray-700 dark:text-gray-200 mt-0.5 space-y-0.5">
            {arc.milestones.map((m, i) => (
              <li key={i}>{m.stage}{m.chapter_hint ? ` (${m.chapter_hint})` : ''}{m.change ? ` — ${m.change}` : ''}</li>
            ))}
          </ol>
        </div>
      )}
      {arc.resolution && <p><b className="text-gray-500 dark:text-gray-400">해소:</b> <span className="text-gray-700 dark:text-gray-200">{arc.resolution}</span></p>}
    </div>
  );
}

/* ============================================================ D. 복선 추적 */
const FORE_STATUS: { value: Foreshadow['status']; label: string; cls: string }[] = [
  { value: 'planted', label: '심음', cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
  { value: 'paid', label: '회수', cls: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300' },
  { value: 'abandoned', label: '폐기', cls: 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400' },
];

function ForeshadowTab({ projectId }: { projectId: string }) {
  const [items, setItems] = useState<Foreshadow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);
  const skipSave = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoaded(false);
      try {
        const res = await storyGuardianApi.getForeshadows(projectId);
        if (cancelled) return;
        skipSave.current = true;
        setItems(res.data.items || []);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) { skipSave.current = false; return; }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try { await storyGuardianApi.saveForeshadows(projectId, items); }
      catch { toast.error('복선 저장 실패'); }
    }, 700);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [items, loaded, projectId]);

  const patch = (id: string, p: Partial<Foreshadow>) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...p } : it)));
  const add = () =>
    setItems((prev) => [...prev, { id: newId(), label: '새 복선', setup: '', setup_chapter: '', payoff: '', payoff_chapter: '', status: 'planted', importance: 'medium', notes: '' }]);
  const del = (id: string) => setItems((prev) => prev.filter((it) => it.id !== id));

  const scan = async () => {
    setIsScanning(true);
    try {
      const res = await storyGuardianApi.scanForeshadows(projectId);
      const sugg = res.data.suggestions || [];
      const existing = new Set(items.map((it) => it.label.trim()));
      const fresh = sugg.filter((s) => !existing.has(s.label.trim()));
      setItems((prev) => [...prev, ...fresh]);
      toast.success(`복선 ${fresh.length}건 추가 (중복 ${sugg.length - fresh.length}건 제외)`);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || '복선 스캔 실패');
    } finally {
      setIsScanning(false);
    }
  };

  const openCount = items.filter((it) => it.status === 'planted').length;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {items.length}개 · <span className="text-amber-600 dark:text-amber-400">미회수 {openCount}</span>
        </p>
      </div>
      <button
        onClick={scan} disabled={isScanning}
        className="w-full px-3 py-2 text-sm bg-accent-100 dark:bg-accent-900/30 hover:bg-accent-200 dark:hover:bg-accent-900/50 text-accent-700 dark:text-accent-300 rounded-lg transition font-medium flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {isScanning ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
        {isScanning ? '스캔 중...' : 'AI로 복선 스캔 (전개에서 추출)'}
      </button>

      {!loaded ? (
        <p className="text-xs text-gray-500 dark:text-gray-400">로딩 중...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 py-4 text-center">복선이 없습니다. 스캔하거나 직접 추가하세요.</p>
      ) : (
        <div className="space-y-2">
          {items.map((it) => (
            <ForeshadowCard key={it.id} item={it} onChange={(p) => patch(it.id, p)} onDelete={() => del(it.id)} />
          ))}
        </div>
      )}

      <button
        onClick={add}
        className="w-full px-3 py-2 text-sm bg-accent-100 dark:bg-accent-900/30 hover:bg-accent-200 dark:hover:bg-accent-900/50 text-accent-600 dark:text-accent-400 rounded-lg transition font-medium flex items-center justify-center gap-2"
      >
        <Plus size={16} /> 복선 추가
      </button>
    </div>
  );
}

function ForeshadowCard({ item, onChange, onDelete }: { item: Foreshadow; onChange: (p: Partial<Foreshadow>) => void; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const status = item.status || 'planted';
  const impCls = item.importance === 'high' ? 'text-red-500' : item.importance === 'low' ? 'text-gray-400' : 'text-amber-500';
  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-2 bg-white dark:bg-gray-800/50">
      <div className="flex items-start gap-1.5">
        <Anchor size={13} className={`mt-1.5 shrink-0 ${impCls}`} />
        <div className="flex-1 min-w-0">
          <input
            value={item.label} onChange={(e) => onChange({ label: e.target.value })} placeholder="복선 이름"
            className="w-full text-sm font-medium px-1.5 py-0.5 border-0 bg-transparent text-gray-900 dark:text-gray-100 focus:outline-none focus:bg-gray-50 dark:focus:bg-gray-700 rounded"
          />
          <div className="flex items-center gap-1 mt-1 px-1.5 flex-wrap">
            {FORE_STATUS.map((s) => (
              <button
                key={s.value} onClick={() => onChange({ status: s.value })}
                className={`text-[11px] px-1.5 py-0.5 rounded transition ${status === s.value ? s.cls + ' font-medium' : 'text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
              >{s.label}</button>
            ))}
            <select
              value={item.importance || 'medium'} onChange={(e) => onChange({ importance: e.target.value as Foreshadow['importance'] })}
              className="text-[11px] px-1 py-0.5 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 ml-1"
            >
              <option value="high">중요도 상</option>
              <option value="medium">중</option>
              <option value="low">하</option>
            </select>
            <button onClick={() => setExpanded((v) => !v)} className="ml-auto text-[11px] text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">
              {expanded ? '접기' : '자세히'}
            </button>
          </div>
          {expanded && (
            <div className="mt-2 space-y-1.5 px-1.5 pb-1">
              <Labeled label="심은 곳 (setup)">
                <textarea value={item.setup || ''} onChange={(e) => onChange({ setup: e.target.value })} rows={2} placeholder="어디서 어떻게 심어졌는가" className={fieldCls} />
              </Labeled>
              <Labeled label="심은 챕터">
                <input value={item.setup_chapter || ''} onChange={(e) => onChange({ setup_chapter: e.target.value })} placeholder="예: 3화" className={fieldCls} />
              </Labeled>
              <Labeled label="회수 계획 (payoff)">
                <textarea value={item.payoff || ''} onChange={(e) => onChange({ payoff: e.target.value })} rows={2} placeholder="어떻게 회수할 것인가" className={fieldCls} />
              </Labeled>
              <Labeled label="회수 챕터">
                <input value={item.payoff_chapter || ''} onChange={(e) => onChange({ payoff_chapter: e.target.value })} placeholder="예: 20화" className={fieldCls} />
              </Labeled>
            </div>
          )}
        </div>
        <button onClick={onDelete} className="p-0.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"><Trash2 size={13} /></button>
      </div>
    </div>
  );
}
