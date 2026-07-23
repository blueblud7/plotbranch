'use client';

import { useEffect, useState } from 'react';
import { Users, Globe, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { charactersApi, worldRulesApi } from '@/lib/api-client';
import { useEditorStore } from '@/lib/store/editorStore';

interface Character {
  id: string;
  name: string;
  aliases?: string;
  role?: string;
  profile?: {
    species?: { major: string };
    personality?: { traits?: string[]; speech_style?: string };
    appearance?: { hair?: string; eyes?: string };
  };
}

interface WorldRule {
  id: string;
  category: string;
  title?: string;
  rule_text?: string;
}

interface SplitViewPanelProps {
  projectId: string;
}

function roleColor(role?: string): string {
  if (!role) return 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400';
  const r = role.toLowerCase();
  if (r.includes('주인공') || r.includes('protagonist')) return 'bg-accent-100 dark:bg-accent-900/40 text-accent-700 dark:text-accent-300';
  if (r.includes('조연') || r.includes('supporting')) return 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300';
  if (r.includes('악당') || r.includes('villain')) return 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300';
  return 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300';
}

function CategoryGroup({ category, rules }: { category: string; rules: WorldRule[] }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mb-2">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide hover:bg-gray-50 dark:hover:bg-gray-800 rounded transition"
      >
        <span>{category}</span>
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
      </button>
      {open && (
        <div className="mt-1 space-y-1">
          {rules.map((r) => (
            <div
              key={r.id}
              className="mx-2 px-3 py-2 bg-gray-50 dark:bg-gray-800 rounded-lg"
            >
              <p className="text-xs font-medium text-gray-800 dark:text-gray-200 mb-0.5">{r.title || '—'}</p>
              {r.rule_text && (
                <p className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2">
                  {r.rule_text}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SplitViewPanel({ projectId }: SplitViewPanelProps) {
  const { splitViewTab, setSplitViewTab } = useEditorStore();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [worldRules, setWorldRules] = useState<WorldRule[]>([]);
  const [query, setQuery] = useState('');
  const [expandedChar, setExpandedChar] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    setIsLoading(true);
    Promise.all([
      charactersApi.listProjectCharacters(projectId),
      worldRulesApi.listProjectWorldRules(projectId),
    ]).then(([cRes, wRes]) => {
      setCharacters(cRes.data);
      setWorldRules((wRes.data as WorldRule[]).filter(
        (r) => !String(r.category || '').startsWith('_')
      ));
    }).catch(() => {}).finally(() => setIsLoading(false));
  }, [projectId]);

  const filteredChars = characters.filter((c) =>
    !query || c.name.toLowerCase().includes(query.toLowerCase()) ||
    (c.aliases || '').toLowerCase().includes(query.toLowerCase())
  );

  const filteredRules = worldRules.filter((r) =>
    !query || (r.title || '').toLowerCase().includes(query.toLowerCase()) ||
    r.category.toLowerCase().includes(query.toLowerCase())
  );

  const groupedRules = filteredRules.reduce<Record<string, WorldRule[]>>((acc, r) => {
    const cat = r.category || '기타';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(r);
    return acc;
  }, {});

  return (
    <div className="w-56 bg-gray-50 dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700 flex flex-col shrink-0 overflow-hidden">
      {/* Tab Header */}
      <div className="flex border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shrink-0">
        <button
          onClick={() => setSplitViewTab('characters')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition ${
            splitViewTab === 'characters'
              ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
          }`}
        >
          <Users size={12} />
          인물
        </button>
        <button
          onClick={() => setSplitViewTab('worldrules')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition ${
            splitViewTab === 'worldrules'
              ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
          }`}
        >
          <Globe size={12} />
          세계관
        </button>
      </div>

      {/* Search */}
      <div className="px-2 py-2 shrink-0">
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
          <Search size={11} className="text-gray-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="검색..."
            className="flex-1 text-xs bg-transparent outline-none text-gray-700 dark:text-gray-200 placeholder-gray-400"
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-4 h-4 border-2 border-accent-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : splitViewTab === 'characters' ? (
          <div className="px-2 pb-4 space-y-1.5">
            {filteredChars.length === 0 ? (
              <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-6">인물 없음</p>
            ) : (
              filteredChars.map((c) => (
                <div key={c.id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
                  <button
                    onClick={() => setExpandedChar(expandedChar === c.id ? null : c.id)}
                    className="w-full flex items-start gap-2 px-3 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                  >
                    {/* Avatar */}
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-accent-400 to-purple-500 flex items-center justify-center text-white text-[11px] font-bold shrink-0 mt-0.5">
                      {c.name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-semibold text-gray-800 dark:text-gray-100 truncate">
                          {c.name}
                        </span>
                        {c.role && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${roleColor(c.role)}`}>
                            {c.role}
                          </span>
                        )}
                      </div>
                      {c.aliases && (
                        <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate">{c.aliases}</p>
                      )}
                    </div>
                    <ChevronDown
                      size={12}
                      className={`text-gray-400 shrink-0 mt-1 transition-transform ${expandedChar === c.id ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {expandedChar === c.id && (
                    <div className="px-3 pb-2.5 border-t border-gray-100 dark:border-gray-800 space-y-1.5">
                      {c.profile?.personality?.traits && c.profile.personality.traits.length > 0 && (
                        <div>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium mt-2 mb-1">성격</p>
                          <div className="flex flex-wrap gap-1">
                            {c.profile.personality.traits.slice(0, 4).map((t, i) => (
                              <span key={i} className="text-[10px] px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded">
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {c.profile?.personality?.speech_style && (
                        <div>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium mb-0.5">말투</p>
                          <p className="text-[10px] text-gray-600 dark:text-gray-300">{c.profile.personality.speech_style}</p>
                        </div>
                      )}
                      {c.profile?.appearance?.hair && (
                        <div>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium mb-0.5">외형</p>
                          <p className="text-[10px] text-gray-600 dark:text-gray-300">
                            {[c.profile.appearance.hair, c.profile.appearance.eyes].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="pb-4">
            {Object.keys(groupedRules).length === 0 ? (
              <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-6">세계관 없음</p>
            ) : (
              Object.entries(groupedRules).map(([cat, rules]) => (
                <CategoryGroup key={cat} category={cat} rules={rules} />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
