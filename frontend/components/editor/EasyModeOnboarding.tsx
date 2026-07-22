'use client';

import { useState, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';

const STORAGE_KEY = 'plotbranch-easy-onboarding-done';

const STEPS = [
  {
    title: '여기에 직접 글을 쓸 수 있어요',
    desc: '에디터에 자유롭게 이야기를 입력하세요.',
    highlight: 'editor',
  },
  {
    title: 'AI가 대신 써줄 수도 있어요',
    desc: '아래 버튼으로 이어쓰기, 대화, 묘사를 자동 생성하세요.',
    highlight: 'floatingbar',
  },
  {
    title: '준비됐나요? 시작해볼까요!',
    desc: '지금 바로 첫 장면을 시작해보세요.',
    highlight: 'none',
  },
];

export default function EasyModeOnboarding() {
  const [step, setStep] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const done = localStorage.getItem(STORAGE_KEY);
      if (!done) setShow(true);
    }
  }, []);

  if (!show) return null;

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      localStorage.setItem(STORAGE_KEY, 'true');
      setShow(false);
    }
  };

  const handleSkip = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setShow(false);
  };

  const current = STEPS[step];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

      {/* Card */}
      <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-8 max-w-sm w-full mx-4 text-center">
        {/* Step indicator */}
        <div className="flex items-center justify-center gap-1.5 mb-6">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition ${
                i === step ? 'bg-violet-500 w-5' : i < step ? 'bg-violet-300' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="mb-2 text-4xl">
          {step === 0 ? '\u{270D}\u{FE0F}' : step === 1 ? '\u{1F916}' : '\u{1F680}'}
        </div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">{current.title}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{current.desc}</p>

        {/* Actions */}
        <div className="flex items-center justify-center gap-3">
          {step < STEPS.length - 1 && (
            <button
              onClick={handleSkip}
              className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
            >
              건너뛰기
            </button>
          )}
          <button
            onClick={handleNext}
            className="flex items-center gap-1.5 px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition"
          >
            {step === STEPS.length - 1 ? '시작하기' : '다음'}
            {step < STEPS.length - 1 && <ChevronRight size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
