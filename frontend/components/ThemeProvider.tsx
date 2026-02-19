'use client';

import { useEffect } from 'react';
import { useEditorStore } from '@/lib/store/editorStore';

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const darkMode = useEditorStore((s) => s.darkMode);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  return <>{children}</>;
}
