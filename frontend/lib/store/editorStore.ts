import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface GraphOptions {
  nodeSpacingX: number;
  laneSpacingY: number;
  nodeRadius: number;
  showChapterTitle: boolean;
  showWordCount: boolean;
  colorScheme: 'blue' | 'rainbow' | 'mono';
}

const DEFAULT_GRAPH_OPTIONS: GraphOptions = {
  nodeSpacingX: 80,
  laneSpacingY: 56,
  nodeRadius: 10,
  showChapterTitle: true,
  showWordCount: false,
  colorScheme: 'blue',
};

interface EditorState {
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  focusMode: boolean;
  darkMode: boolean;
  fontFamily: 'sans' | 'serif';
  charGoal: number;
  graphOptions: GraphOptions;
  mode: 'easy' | 'expert';
  // New features
  typewriterMode: boolean;
  showFocusTimer: boolean;
  charCountMode: 'with_spaces' | 'without_spaces';
  aiCreativity: number; // 1–5
  splitView: boolean;
  splitViewTab: 'characters' | 'worldrules';
  // Actions
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  toggleFocusMode: () => void;
  setFocusMode: (value: boolean) => void;
  toggleDarkMode: () => void;
  setFontFamily: (font: 'sans' | 'serif') => void;
  setCharGoal: (goal: number) => void;
  setGraphOptions: (options: GraphOptions) => void;
  setMode: (mode: 'easy' | 'expert') => void;
  toggleTypewriterMode: () => void;
  toggleFocusTimer: () => void;
  setCharCountMode: (mode: 'with_spaces' | 'without_spaces') => void;
  setAiCreativity: (level: number) => void;
  toggleSplitView: () => void;
  setSplitViewTab: (tab: 'characters' | 'worldrules') => void;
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
      graphOptions: DEFAULT_GRAPH_OPTIONS,
      mode: 'easy',
      typewriterMode: false,
      showFocusTimer: false,
      charCountMode: 'without_spaces',
      aiCreativity: 3,
      splitView: false,
      splitViewTab: 'characters',
      toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
      toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
      toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
      setFocusMode: (value) => set({ focusMode: value }),
      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),
      setFontFamily: (font) => set({ fontFamily: font }),
      setCharGoal: (goal) => set({ charGoal: goal }),
      setGraphOptions: (options) => set({ graphOptions: options }),
      setMode: (mode) => set({ mode }),
      toggleTypewriterMode: () => set((s) => ({ typewriterMode: !s.typewriterMode })),
      toggleFocusTimer: () => set((s) => ({ showFocusTimer: !s.showFocusTimer })),
      setCharCountMode: (mode) => set({ charCountMode: mode }),
      setAiCreativity: (level) => set({ aiCreativity: level }),
      toggleSplitView: () => set((s) => ({ splitView: !s.splitView })),
      setSplitViewTab: (tab) => set({ splitViewTab: tab }),
    }),
    {
      name: 'plotbranch-editor',
    }
  )
);
