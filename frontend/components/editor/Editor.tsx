'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import Mention from '@tiptap/extension-mention';
import EditorToolbar from './EditorToolbar';
import SceneMetaBar from './SceneMetaBar';
import { useEditorStore } from '@/lib/store/editorStore';
import { charactersApi, worldRulesApi } from '@/lib/api-client';
import { createMentionSuggestion } from './mentionSuggestion';
import { EntityHighlightExtension, EntityItem, setEntityClickHandler } from './EntityHighlightExtension';
import EntityDetailCard from './EntityDetailCard';
import FocusTimerWidget from './FocusTimerWidget';
import './editor.css';

interface Chapter {
  id: string;
  title: string;
  content_json: Record<string, any>;
  word_count: number;
  scene_meta?: Record<string, any> | null;
}

interface MentionCharacter {
  id: string;
  name: string;
  aliases?: string;
  role?: string;
}

interface EditorProps {
  chapter: Chapter | null;
  onSave: (content: Record<string, any>) => Promise<void>;
  isLoading: boolean;
  projectId?: string;
  onSelectionChange?: (text: string) => void;
  onPolishRequest?: (text: string, action: string) => void;
  insertTrigger?: { content: string; id: number } | null;
  onCharCountChange?: (count: number) => void;
}

function getCharCount(text: string, mode: 'with_spaces' | 'without_spaces'): number {
  return mode === 'without_spaces' ? text.replace(/\s/g, '').length : text.length;
}

export default function Editor({ chapter, onSave, isLoading, projectId, onSelectionChange, onPolishRequest, insertTrigger, onCharCountChange }: EditorProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [charCount, setCharCount] = useState(0);
  const [selectedText, setSelectedText] = useState('');
  const [toolbarPos, setToolbarPos] = useState<{ top: number; left: number } | null>(null);
  const [activeEntity, setActiveEntity] = useState<EntityItem | null>(null);
  const [cardPos, setCardPos] = useState<{ x: number; y: number } | null>(null);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const charactersRef = useRef<MentionCharacter[]>([]);
  const worldRulesRef = useRef<any[]>([]);
  const refreshEntityListRef = useRef<() => void>(() => {});
  const { charGoal, focusMode, fontFamily, typewriterMode, showFocusTimer, charCountMode, toggleFocusTimer } = useEditorStore();

  // Load characters for mention
  useEffect(() => {
    if (!projectId) return;
    charactersApi.listProjectCharacters(projectId).then((res) => {
      const chars = res.data.map((c: any) => ({
        id: c.id,
        name: c.name,
        aliases: c.aliases,
        role: c.role,
      }));
      charactersRef.current = chars;
    }).catch(() => {});
  }, [projectId]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        paragraph: {
          HTMLAttributes: {
            class: 'text-base leading-relaxed',
          },
        },
      }),
      Link,
      Underline,
      Placeholder.configure({
        placeholder: '여기에 이야기를 써주세요...',
      }),
      Mention.configure({
        HTMLAttributes: {
          class: 'mention',
        },
        suggestion: createMentionSuggestion(() => charactersRef.current),
        renderLabel({ node }) {
          return `@${node.attrs.label ?? node.attrs.id}`;
        },
      }),
      EntityHighlightExtension,
    ],
    content: chapter?.content_json || { type: 'doc', content: [] },
    editorProps: {
      attributes: {
        class:
          'prose prose-lg max-w-[42rem] mx-auto focus:outline-none px-8 py-12 text-gray-900 dark:text-gray-100',
      },
    },
    onUpdate: ({ editor }) => {
      if (editor.isEmpty) {
        setCharCount(0);
        onCharCountChange?.(0);
      } else {
        const text = editor.getText();
        const count = getCharCount(text, charCountMode);
        setCharCount(count);
        onCharCountChange?.(count);
      }
    },
    onFocus: () => {
      refreshEntityListRef.current();
    },
    onSelectionUpdate: ({ editor }) => {
      const { from, to } = editor.state.selection;

      // Typewriter mode: keep cursor line vertically centered
      if (typewriterMode) {
        try {
          const coords = editor.view.coordsAtPos(from);
          const container = editorContainerRef.current;
          if (container) {
            const rect = container.getBoundingClientRect();
            const targetTop = container.scrollTop + (coords.top - rect.top) - rect.height / 2;
            container.scrollTo({ top: targetTop, behavior: 'smooth' });
          }
        } catch { /* ignore */ }
      }

      if (from === to) {
        setSelectedText('');
        setToolbarPos(null);
        if (onSelectionChange) onSelectionChange('');
        return;
      }

      const text = editor.state.doc.textBetween(from, to, ' ');
      setSelectedText(text);
      if (onSelectionChange) onSelectionChange(text);

      if (text.length > 0) {
        try {
          const coords = editor.view.coordsAtPos(from);
          const container = editorContainerRef.current;
          if (container) {
            const rect = container.getBoundingClientRect();
            setToolbarPos({
              top: coords.top - rect.top - 44,
              left: Math.max(0, coords.left - rect.left),
            });
          }
        } catch {
          setToolbarPos(null);
        }
      }
    },
  });

  // Load characters and world rules for entity highlighting
  const refreshEntityList = useCallback((): void => {
    if (!projectId || !editor) return;

    const buildEntityList = () => {
      const characterEntities: EntityItem[] = charactersRef.current.map((c) => ({
        id: c.id,
        name: c.name,
        type: 'character' as const,
        aliases: c.aliases,
        data: c,
      }));
      const locationEntities: EntityItem[] = worldRulesRef.current.map((r) => ({
        id: r.id,
        name: r.title,
        type: 'location' as const,
        data: r,
      }));
      editor.commands.setEntityList([...characterEntities, ...locationEntities]);
    };

    charactersApi.listProjectCharacters(projectId).then((res) => {
      const chars = res.data.map((c: any) => ({
        id: c.id,
        name: c.name,
        aliases: c.aliases,
        role: c.role,
      }));
      charactersRef.current = chars;
      buildEntityList();
    }).catch(() => {});

    worldRulesApi.listProjectWorldRules(projectId).then((res) => {
      const rules = (res.data as any[]).filter(
        (r) => r.title && !String(r.category || '').startsWith('_ai_')
      );
      worldRulesRef.current = rules;
      buildEntityList();
    }).catch(() => {});
  }, [projectId, editor]);

  useEffect(() => {
    refreshEntityListRef.current = refreshEntityList;
  }, [refreshEntityList]);

  useEffect(() => {
    refreshEntityList();
  }, [refreshEntityList]);

  // Set entity click handler
  useEffect(() => {
    if (!editor) return;
    setEntityClickHandler(editor, (entity, pos) => {
      setActiveEntity(entity);
      setCardPos(pos);
    });
  }, [editor]);

  // Insert text from writing assistant
  const insertTriggerIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!insertTrigger || !editor) return;
    if (insertTrigger.id === insertTriggerIdRef.current) return;
    insertTriggerIdRef.current = insertTrigger.id;

    const paragraphs = insertTrigger.content
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
      .join('');

    editor.commands.focus('end');
    editor.commands.insertContent('<p></p>' + paragraphs);
  }, [insertTrigger, editor]);

  // Auto-save every 30 seconds
  useEffect(() => {
    if (!editor || !chapter || isSaving) return;

    const timer = setInterval(async () => {
      const content = editor.getJSON();
      setIsSaving(true);
      try {
        await onSave(content);
        setLastSaved(new Date());
      } catch (error) {
        console.error('Auto-save failed:', error);
      } finally {
        setIsSaving(false);
      }
    }, 30000);

    return () => clearInterval(timer);
  }, [editor, chapter, isSaving, onSave]);

  // Update editor when chapter changes
  useEffect(() => {
    if (!editor || !chapter) return;

    const content = chapter.content_json || { type: 'doc', content: [] };
    editor.commands.setContent(content);
    const text = editor.getText();
    setCharCount(getCharCount(text, charCountMode));
  }, [chapter, editor]);

  // Recalculate char count when display mode changes
  useEffect(() => {
    if (!editor) return;
    const text = editor.getText();
    const count = getCharCount(text, charCountMode);
    setCharCount(count);
    onCharCountChange?.(count);
  }, [charCountMode]);

  const handleSave = useCallback(async () => {
    if (!editor || !chapter) return;

    setIsSaving(true);
    try {
      const content = editor.getJSON();
      await onSave(content);
      setLastSaved(new Date());
    } finally {
      setIsSaving(false);
    }
  }, [editor, chapter, onSave]);

  // Ctrl+S shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  const handlePolishAction = (action: string) => {
    if (!selectedText || !onPolishRequest) return;
    setToolbarPos(null);
    onPolishRequest(selectedText, action);
  };

  if (isLoading || !chapter) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white dark:bg-gray-900">
        <div className="text-center">
          <p className="text-gray-500 dark:text-gray-400 mb-4">챕터를 선택해주세요</p>
          <p className="text-sm text-gray-400 dark:text-gray-500">좌측 패널에서 브랜치와 챕터를 선택합니다</p>
        </div>
      </div>
    );
  }

  const fontClass = fontFamily === 'serif' ? 'font-serif' : 'font-sans';
  const modeLabel = charCountMode === 'without_spaces' ? '공백제외' : '공백포함';

  return (
    <div className={`flex-1 flex flex-col bg-white dark:bg-gray-900 ${fontClass} relative`}>
      {/* Toolbar */}
      <EditorToolbar editor={editor} onSave={handleSave} isSaving={isSaving} />

      {/* Scene Metadata Bar */}
      <SceneMetaBar chapterId={chapter.id} initialMeta={chapter.scene_meta} />

      {/* Typewriter mode indicator */}
      {typewriterMode && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
          <div className="px-2 py-0.5 bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-400 text-[10px] rounded-full">
            타이프라이터 모드
          </div>
        </div>
      )}

      {/* Editor Content */}
      <div
        ref={editorContainerRef}
        className={`flex-1 overflow-y-auto relative ${focusMode ? 'max-w-2xl mx-auto w-full px-8 py-12' : ''} ${typewriterMode ? 'scroll-smooth' : ''}`}
      >
        {/* Typewriter center line indicator */}
        {typewriterMode && (
          <div
            className="absolute left-0 right-0 pointer-events-none border-t border-accent-200 dark:border-accent-900/60 opacity-40"
            style={{ top: '50%' }}
          />
        )}

        {/* Floating selection toolbar */}
        {toolbarPos && selectedText.length > 0 && (
          <div
            className="absolute z-50 flex gap-1 bg-gray-900 dark:bg-gray-700 rounded-lg shadow-lg px-2 py-1"
            style={{ top: toolbarPos.top, left: toolbarPos.left }}
          >
            <button
              onMouseDown={(e) => { e.preventDefault(); handlePolishAction('polish'); }}
              className="text-xs text-white hover:text-accent-300 px-2 py-1 rounded transition whitespace-nowrap"
            >
              ✨ 다듬기
            </button>
            <button
              onMouseDown={(e) => { e.preventDefault(); handlePolishAction('expand'); }}
              className="text-xs text-white hover:text-green-300 px-2 py-1 rounded transition whitespace-nowrap"
            >
              ↕ 확장
            </button>
            <button
              onMouseDown={(e) => { e.preventDefault(); handlePolishAction('shorten'); }}
              className="text-xs text-white hover:text-yellow-300 px-2 py-1 rounded transition whitespace-nowrap"
            >
              ≡ 요약
            </button>
          </div>
        )}
        <EditorContent editor={editor} />
      </div>

      {/* Entity Detail Card */}
      {activeEntity && cardPos && (
        <EntityDetailCard
          entity={activeEntity}
          position={cardPos}
          onClose={() => { setActiveEntity(null); setCardPos(null); }}
        />
      )}

      {/* Focus Timer Widget */}
      {showFocusTimer && (
        <FocusTimerWidget onClose={toggleFocusTimer} />
      )}

      {/* Status Bar */}
      <div className="border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-6 py-3 flex justify-between items-center text-sm text-gray-600 dark:text-gray-400">
        <div className="flex gap-4 items-center">
          <button
            onClick={() => useEditorStore.getState().setCharCountMode(charCountMode === 'without_spaces' ? 'with_spaces' : 'without_spaces')}
            className="tabular-nums hover:text-accent-600 dark:hover:text-accent-400 transition text-left"
            title={`클릭하여 ${charCountMode === 'without_spaces' ? '공백 포함' : '공백 제외'} 전환`}
          >
            {charCount.toLocaleString()}자 / {charGoal.toLocaleString()}자{' '}
            <span className="text-xs text-gray-400 dark:text-gray-500">({modeLabel})</span>
          </button>
          <span className="text-xs">
            진행률: {Math.min(Math.round((charCount / charGoal) * 100), 100)}%
          </span>
        </div>
        <div className="flex gap-4 items-center">
          {isSaving && <span className="text-accent-600 dark:text-accent-400">저장 중...</span>}
          {lastSaved && !isSaving && (
            <span className="text-xs text-gray-500 dark:text-gray-500">
              마지막 저장: {lastSaved.toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
