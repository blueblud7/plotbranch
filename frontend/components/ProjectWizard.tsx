'use client';

import { useState } from 'react';
import {
  ChevronRight, ChevronLeft, X, Sparkles, Check,
  BookOpen, FileText, User, Globe, Palette,
} from 'lucide-react';
import { projectsApi, branchesApi, charactersApi, worldRulesApi } from '@/lib/api-client';
import { toast } from 'sonner';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// ─── Static data ────────────────────────────────────────────────────────────

const GENRES = ['판타지', '현대 판타지', '무협', 'SF', '로맨스 판타지', '현대물', '역사물', '공포/스릴러', '이세계', '아포칼립스'];
const THEMES = ['성장', '복수', '사랑', '구원', '생존', '탐험', '권력', '우정', '가족', '정체성'];
const TRAITS = ['강인함', '섬세함', '유머', '집착', '냉철함', '열정', '순수함', '교활함', '정의감', '카리스마', '소심함', '호기심'];
const POV_OPTIONS = ['1인칭', '3인칭 제한', '3인칭 전지적'];
const TONES = ['웅장하고 서사적', '어둡고 묵직한', '가볍고 경쾌한', '긴장감 넘치는', '감성적이고 서정적', '유머러스한', '담담하고 건조한'];

const STEPS = [
  { id: 1, label: '기본 정보', icon: BookOpen, desc: '소설의 제목과 장르를 설정하세요' },
  { id: 2, label: '시놉시스', icon: FileText, desc: '이야기의 큰 흐름을 작성하세요' },
  { id: 3, label: '주인공', icon: User, desc: '메인 캐릭터를 소개하세요' },
  { id: 4, label: '세계관', icon: Globe, desc: '이야기의 배경과 규칙을 정하세요' },
  { id: 5, label: '스타일', icon: Palette, desc: '글쓰기 스타일을 선택하세요' },
];

// ─── Types ──────────────────────────────────────────────────────────────────

interface WizardData {
  // Step 1
  title: string;
  genre: string;
  themes: string[];
  // Step 2
  synopsis: string;
  // Step 3
  heroName: string;
  heroRole: string;
  heroTraits: string[];
  heroDesc: string;
  // Step 4
  worldSetting: string;
  worldRules: string;
  // Step 5
  pov: string;
  tone: string;
  styleNote: string;
}

interface ProjectWizardProps {
  onComplete: (projectId: string) => void;
  onCancel: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ProjectWizard({ onComplete, onCancel }: ProjectWizardProps) {
  const [step, setStep] = useState(1);
  const [isCreating, setIsCreating] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [data, setData] = useState<WizardData>({
    title: '', genre: '', themes: [],
    synopsis: '',
    heroName: '', heroRole: '', heroTraits: [], heroDesc: '',
    worldSetting: '', worldRules: '',
    pov: '3인칭 제한', tone: '', styleNote: '',
  });

  const set = (key: keyof WizardData, value: any) =>
    setData((prev) => ({ ...prev, [key]: value }));

  const toggleArr = (key: keyof WizardData, val: string) => {
    const arr = data[key] as string[];
    set(key, arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  // AI 시놉시스 생성
  const generateSynopsis = async () => {
    if (!data.title && !data.genre) {
      toast.error('제목이나 장르를 먼저 입력해주세요');
      return;
    }
    setIsGenerating(true);
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : '';
    try {
      const prompt = `제목: ${data.title || '미정'}
장르: ${data.genre || '미정'}
주제: ${data.themes.join(', ') || '미정'}

위 정보를 바탕으로 웹소설 시놉시스를 3-4문장으로 작성해주세요. 독자의 흥미를 끄는 매력적인 시놉시스를 한국어로 작성하세요.`;

      const res = await fetch(`${API_BASE_URL}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          project_id: 'wizard',
          message: prompt,
          chapter_content: '',
        }),
      });

      const reader = res.body?.getReader();
      if (!reader) throw new Error('no stream');
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const payload = line.slice(6).trim();
            if (payload === '[DONE]') break;
            try {
              const parsed = JSON.parse(payload);
              if (parsed.text) {
                accumulated += parsed.text;
                set('synopsis', accumulated);
              }
            } catch {}
          }
        }
      }
    } catch {
      toast.error('시놉시스 생성 실패');
    } finally {
      setIsGenerating(false);
    }
  };

  // 최종 프로젝트 생성
  const handleCreate = async () => {
    if (!data.title.trim()) {
      toast.error('프로젝트 제목을 입력해주세요');
      setStep(1);
      return;
    }
    setIsCreating(true);
    try {
      // 1. 프로젝트 생성
      const projRes = await projectsApi.createProject({
        title: data.title,
        description: data.synopsis || undefined,
        genre: data.genre || undefined,
      });
      const projectId: string = projRes.data.id;

      // 2. 메인 브랜치 생성
      await branchesApi.createBranch({
        project_id: projectId,
        name: '메인',
        is_main: true,
      });

      // 3. 주인공 캐릭터 저장
      if (data.heroName.trim()) {
        await charactersApi.createCharacter({
          project_id: projectId,
          name: data.heroName,
          profile_json: {
            role: data.heroRole || '주인공',
            personality: {
              traits: data.heroTraits,
            },
            notes: data.heroDesc || undefined,
          },
        });
      }

      // 4. 세계관 규칙 저장
      if (data.worldSetting.trim()) {
        await worldRulesApi.createWorldRule({
          project_id: projectId,
          category: 'geography',
          title: '배경 설정',
          rule_text: data.worldSetting,
        });
      }
      if (data.worldRules.trim()) {
        await worldRulesApi.createWorldRule({
          project_id: projectId,
          category: 'general',
          title: '핵심 세계관 규칙',
          rule_text: data.worldRules,
        });
      }

      // 5. 스타일 프로필 저장
      if (data.pov || data.tone || data.styleNote) {
        const styleData = {
          pov: data.pov,
          tone: data.tone,
          sentence_style: '중문 위주',
          summary: [
            data.pov,
            data.tone,
            data.styleNote,
          ].filter(Boolean).join(', '),
        };
        await worldRulesApi.createWorldRule({
          project_id: projectId,
          category: '_ai_style',
          title: 'AI 문체 프로필',
          rule_text: JSON.stringify(styleData),
        });
      }

      toast.success('프로젝트가 생성되었습니다! 🎉');
      onComplete(projectId);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || '프로젝트 생성 실패');
    } finally {
      setIsCreating(false);
    }
  };

  const canGoNext = step === 1 ? data.title.trim().length > 0 : true;

  const chipClass = (active: boolean) =>
    `text-xs px-2.5 py-1 rounded-full border cursor-pointer transition select-none ${
      active
        ? 'bg-blue-600 border-blue-600 text-white'
        : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-blue-400'
    }`;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">새 프로젝트 만들기</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">{STEPS[step - 1].desc}</p>
          </div>
          <button onClick={onCancel} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
            <X size={18} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="px-6 py-3 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <div className="flex items-center gap-2">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const done = step > s.id;
              const active = step === s.id;
              return (
                <div key={s.id} className="flex items-center gap-2 flex-1">
                  <div className={`flex items-center gap-1.5 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : done ? 'text-green-500' : 'text-gray-400 dark:text-gray-500'}`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 text-xs font-bold transition ${
                      done ? 'bg-green-500 border-green-500 text-white' :
                      active ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400' :
                      'border-gray-300 dark:border-gray-600'
                    }`}>
                      {done ? <Check size={12} /> : s.id}
                    </div>
                    <span className={`text-xs font-medium hidden sm:block ${active ? '' : 'opacity-60'}`}>{s.label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 rounded ${step > s.id ? 'bg-green-400' : 'bg-gray-200 dark:bg-gray-700'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">

          {/* Step 1: 기본 정보 */}
          {step === 1 && (
            <>
              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5">
                  소설 제목 <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={data.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="예: 마법사의 귀환, 빙의한 악녀의 반전"
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2">장르</label>
                <div className="flex flex-wrap gap-2">
                  {GENRES.map((g) => (
                    <span key={g} onClick={() => set('genre', data.genre === g ? '' : g)} className={chipClass(data.genre === g)}>{g}</span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2">주제 <span className="text-gray-400 font-normal text-xs">(복수 선택)</span></label>
                <div className="flex flex-wrap gap-2">
                  {THEMES.map((t) => (
                    <span key={t} onClick={() => toggleArr('themes', t)} className={chipClass(data.themes.includes(t))}>{t}</span>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Step 2: 시놉시스 */}
          {step === 2 && (
            <>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-semibold text-gray-800 dark:text-gray-200">시놉시스</label>
                <button
                  onClick={generateSynopsis}
                  disabled={isGenerating}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg transition"
                >
                  <Sparkles size={12} className={isGenerating ? 'animate-spin' : ''} />
                  {isGenerating ? 'AI 생성 중...' : 'AI로 작성'}
                </button>
              </div>
              <textarea
                value={data.synopsis}
                onChange={(e) => set('synopsis', e.target.value)}
                placeholder={`예: 평범한 회사원 김지현은 어느 날 눈을 떠보니 자신이 즐겨 읽던 소설 속 악녀로 빙의해 있었다. 원작에서 비참한 최후를 맞이하는 이 캐릭터로서 살아남기 위해, 그녀는 모든 것을 바꿔야 한다...`}
                rows={6}
                className="w-full px-4 py-3 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400 leading-relaxed"
              />
              <p className="text-xs text-gray-400 dark:text-gray-500">이 단계는 건너뛰어도 됩니다. 나중에 언제든지 수정할 수 있어요.</p>
            </>
          )}

          {/* Step 3: 주인공 */}
          {step === 3 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5">이름</label>
                  <input
                    type="text"
                    value={data.heroName}
                    onChange={(e) => set('heroName', e.target.value)}
                    placeholder="예: 이재환, 세라피나"
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5">역할</label>
                  <input
                    type="text"
                    value={data.heroRole}
                    onChange={(e) => set('heroRole', e.target.value)}
                    placeholder="예: 주인공, 마법사, 황제"
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2">성격 특성 <span className="text-gray-400 font-normal text-xs">(복수 선택)</span></label>
                <div className="flex flex-wrap gap-2">
                  {TRAITS.map((t) => (
                    <span key={t} onClick={() => toggleArr('heroTraits', t)} className={chipClass(data.heroTraits.includes(t))}>{t}</span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5">한 줄 소개</label>
                <input
                  type="text"
                  value={data.heroDesc}
                  onChange={(e) => set('heroDesc', e.target.value)}
                  placeholder="예: 전직 마법사이지만 모든 능력을 잃고 평민으로 살아가는 인물"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
                />
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500">이 단계는 건너뛰어도 됩니다. 에디터에서 더 상세히 설정할 수 있어요.</p>
            </>
          )}

          {/* Step 4: 세계관 */}
          {step === 4 && (
            <>
              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5">배경 설명</label>
                <textarea
                  value={data.worldSetting}
                  onChange={(e) => set('worldSetting', e.target.value)}
                  placeholder="예: 마법이 사라진 지 300년이 지난 중세 왕국. 귀족과 평민 사이의 계급 갈등이 극에 달해 있으며, 비밀 결사가 혁명을 준비 중이다..."
                  rows={4}
                  className="w-full px-4 py-3 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5">핵심 규칙 / 세계관 설정</label>
                <textarea
                  value={data.worldRules}
                  onChange={(e) => set('worldRules', e.target.value)}
                  placeholder="예: 마법을 사용하면 수명이 단축된다. 왕족만이 용을 계약수로 삼을 수 있다. 사후 세계는 존재하지 않는다..."
                  rows={3}
                  className="w-full px-4 py-3 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400 leading-relaxed"
                />
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500">이 단계는 건너뛰어도 됩니다. 왼쪽 사이드바의 세계관 탭에서 언제든 추가할 수 있어요.</p>
            </>
          )}

          {/* Step 5: 스타일 + 최종 확인 */}
          {step === 5 && (
            <>
              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2">시점</label>
                <div className="flex gap-2">
                  {POV_OPTIONS.map((p) => (
                    <button
                      key={p}
                      onClick={() => set('pov', p)}
                      className={`flex-1 py-2 text-sm rounded-xl border transition ${
                        data.pov === p
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-blue-400'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2">분위기 / 톤</label>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((t) => (
                    <span key={t} onClick={() => set('tone', data.tone === t ? '' : t)} className={chipClass(data.tone === t)}>{t}</span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5">글쓰기 지침 <span className="text-gray-400 font-normal text-xs">(선택)</span></label>
                <input
                  type="text"
                  value={data.styleNote}
                  onChange={(e) => set('styleNote', e.target.value)}
                  placeholder="예: 대사보다 내면 묘사 중심, 문장은 간결하게"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
                />
              </div>

              {/* Summary */}
              <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-4 bg-gray-50 dark:bg-gray-800 space-y-2 text-sm">
                <p className="font-semibold text-gray-800 dark:text-gray-200 mb-3">📋 설정 요약</p>
                <Row label="제목" value={data.title} required />
                <Row label="장르" value={data.genre || '—'} />
                <Row label="주제" value={data.themes.join(', ') || '—'} />
                <Row label="주인공" value={data.heroName || '—'} />
                <Row label="시점" value={data.pov} />
                <Row label="톤" value={data.tone || '—'} />
                <Row label="시놉시스" value={data.synopsis ? `${data.synopsis.slice(0, 60)}...` : '—'} />
                <Row label="세계관" value={data.worldSetting ? '✓ 입력됨' : '—'} />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between shrink-0">
          <div>
            {step > 1 && (
              <button
                onClick={() => setStep((s) => s - 1)}
                className="flex items-center gap-1.5 px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
              >
                <ChevronLeft size={16} /> 이전
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* 선택 단계 건너뛰기 (step 2~4) */}
            {step >= 2 && step <= 4 && (
              <button
                onClick={() => setStep((s) => s + 1)}
                className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
              >
                건너뛰기
              </button>
            )}

            {step < 5 ? (
              <button
                onClick={() => setStep((s) => s + 1)}
                disabled={!canGoNext}
                className="flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-medium rounded-xl transition"
              >
                다음 <ChevronRight size={16} />
              </button>
            ) : (
              <button
                onClick={handleCreate}
                disabled={isCreating}
                className="flex items-center gap-2 px-6 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition"
              >
                {isCreating ? '생성 중...' : '🚀 프로젝트 생성'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, required }: { label: string; value: string; required?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-xs text-gray-500 dark:text-gray-400 w-16 shrink-0">{label}</span>
      <span className={`text-xs ${required && value === '' ? 'text-red-400' : 'text-gray-700 dark:text-gray-300'} leading-relaxed`}>
        {value || (required ? '⚠ 필수 항목' : '—')}
      </span>
    </div>
  );
}
