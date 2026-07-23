'use client';

import { useEditorStore } from '@/lib/store/editorStore';

interface ModeSwitchDialogProps {
  targetMode: 'easy' | 'expert';
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ModeSwitchDialog({ targetMode, onConfirm, onCancel }: ModeSwitchDialogProps) {
  const { setMode } = useEditorStore();

  const handleConfirm = () => {
    setMode(targetMode);
    onConfirm();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-sm w-full p-6">
        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">
          {targetMode === 'expert' ? '전문가 모드로 전환' : '쉬운 모드로 전환'}
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">
          {targetMode === 'expert'
            ? '브랜치, 세계관, 일관성 검사 등 모든 기능을 사용할 수 있습니다.'
            : '간단한 인터페이스로 AI와 함께 이야기를 써나갈 수 있습니다.'}
        </p>
        <p className="text-xs text-gray-400 dark:text-gray-500 mb-6">
          데이터는 그대로 유지되며, UI만 변경됩니다.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
          >
            취소
          </button>
          <button
            onClick={handleConfirm}
            className="px-5 py-2 bg-accent-600 hover:bg-accent-700 text-white text-sm font-medium rounded-xl transition"
          >
            전환하기
          </button>
        </div>
      </div>
    </div>
  );
}
