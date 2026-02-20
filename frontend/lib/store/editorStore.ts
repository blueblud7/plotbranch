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
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  toggleFocusMode: () => void;
  setFocusMode: (value: boolean) => void;
  toggleDarkMode: () => void;
  setFontFamily: (font: 'sans' | 'serif') => void;
  setCharGoal: (goal: number) => void;
  setGraphOptions: (options: GraphOptions) => void;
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
      toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
      toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
      toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
      setFocusMode: (value) => set({ focusMode: value }),
      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),
      setFontFamily: (font) => set({ fontFamily: font }),
      setCharGoal: (goal) => set({ charGoal: goal }),
      setGraphOptions: (options) => set({ graphOptions: options }),
    }),
    {
      name: 'plotbranch-editor',
    }
  )
);
