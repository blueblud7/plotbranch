'use client';

import { useEditorStore } from '@/lib/store/editorStore';
import { Sparkles, Wrench, Check } from 'lucide-react';

export default function ModeSelector() {
  const { mode, setMode } = useEditorStore();

  const cards: { id: 'easy' | 'expert'; icon: typeof Sparkles; title: string; desc: string }[] = [
    {
      id: 'easy',
      icon: Sparkles,
      title: '쉬운 모드',
      desc: '클릭 몇 번으로 AI가 이야기를 만들어드려요',
    },
    {
      id: 'expert',
      icon: Wrench,
      title: '전문가 모드',
      desc: '브랜치, 세계관, 일관성 검사까지 모든 기능을 직접 제어하세요',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 mb-8">
      {cards.map((card) => {
        const active = mode === card.id;
        const Icon = card.icon;
        return (
          <button
            key={card.id}
            onClick={() => setMode(card.id)}
            className={`relative text-left p-5 rounded-2xl border-2 transition-all ${
              active
                ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20 shadow-sm'
                : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            {active && (
              <div className="absolute top-3 right-3 w-5 h-5 bg-violet-500 rounded-full flex items-center justify-center">
                <Check size={12} className="text-white" />
              </div>
            )}
            <Icon size={24} className={active ? 'text-violet-600 dark:text-violet-400' : 'text-gray-400 dark:text-gray-500'} />
            <h3 className={`text-sm font-bold mt-2 ${active ? 'text-violet-700 dark:text-violet-300' : 'text-gray-800 dark:text-gray-200'}`}>
              {card.title}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
              {card.desc}
            </p>
          </button>
        );
      })}
    </div>
  );
}
