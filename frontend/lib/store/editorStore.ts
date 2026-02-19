import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface EditorState {
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  focusMode: boolean;
  darkMode: boolean;
  fontFamily: 'sans' | 'serif';
  charGoal: number;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  toggleFocusMode: () => void;
  setFocusMode: (value: boolean) => void;
  toggleDarkMode: () => void;
  setFontFamily: (font: 'sans' | 'serif') => void;
  setCharGoal: (goal: number) => void;
}

export const useEditorStore = create<EditorState>()(
  persist(
    (set) => ({
      leftPanelOpen: true,
      rightPanelOpen: true,
      focusMode: false,
      darkMode: false,
      fontFamily: 'sans',
      charGoal: 5000,
      toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
      toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
      toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
      setFocusMode: (value) => set({ focusMode: value }),
      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),
      setFontFamily: (font) => set({ fontFamily: font }),
      setCharGoal: (goal) => set({ charGoal: goal }),
    }),
    {
      name: 'plotbranch-editor',
    }
  )
);
