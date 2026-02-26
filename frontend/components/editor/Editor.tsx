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
}

function calculateCharCount(content: string): number {
  return content.replace(/\s/g, '').length;
}

export default function Editor({ chapter, onSave, isLoading, projectId, onSelectionChange, onPolishRequest, insertTrigger }: EditorProps) {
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
  const { charGoal, focusMode, fontFamily } = useEditorStore();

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
          'prose prose-base max-w-none focus:outline-none px-8 py-6 text-gray-900 dark:text-gray-100',
      },
    },
    onUpdate: ({ editor }) => {
      if (editor.isEmpty) {
        setCharCount(0);
      } else {
        const text = editor.getText();
        setCharCount(calculateCharCount(text));
      }
    },
    onFocus: () => {
      refreshEntityListRef.current();
    },
    onSelectionUpdate: ({ editor }) => {
      const { from, to } = editor.state.selection;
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
        // Get cursor position for toolbar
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

    // Convert plain text to TipTap paragraph nodes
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
    }, 30000); // 30 seconds

    return () => clearInterval(timer);
  }, [editor, chapter, isSaving, onSave]);

  // Update editor when chapter changes
  useEffect(() => {
    if (!editor || !chapter) return;

    const content = chapter.content_json || { type: 'doc', content: [] };
    editor.commands.setContent(content);
    setCharCount(calculateCharCount(editor.getText()));
  }, [chapter, editor]);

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

  return (
    <div className={`flex-1 flex flex-col bg-white dark:bg-gray-900 ${fontClass}`}>
      {/* Toolbar */}
      <EditorToolbar editor={editor} onSave={handleSave} isSaving={isSaving} />

      {/* Scene Metadata Bar */}
      <SceneMetaBar chapterId={chapter.id} initialMeta={chapter.scene_meta} />

      {/* Editor Content */}
      <div
        ref={editorContainerRef}
        className={`flex-1 overflow-y-auto relative ${focusMode ? 'max-w-2xl mx-auto w-full px-8 py-12' : ''}`}
      >
        {/* Floating selection toolbar */}
        {toolbarPos && selectedText.length > 0 && (
          <div
            className="absolute z-50 flex gap-1 bg-gray-900 dark:bg-gray-700 rounded-lg shadow-lg px-2 py-1"
            style={{ top: toolbarPos.top, left: toolbarPos.left }}
          >
            <button
              onMouseDown={(e) => { e.preventDefault(); handlePolishAction('polish'); }}
              className="text-xs text-white hover:text-blue-300 px-2 py-1 rounded transition whitespace-nowrap"
              title="선택 텍스트 다듬기"
            >
              ✨ 다듬기
            </button>
            <button
              onMouseDown={(e) => { e.preventDefault(); handlePolishAction('expand'); }}
              className="text-xs text-white hover:text-green-300 px-2 py-1 rounded transition whitespace-nowrap"
              title="선택 텍스트 확장"
            >
              ↕ 확장
            </button>
            <button
              onMouseDown={(e) => { e.preventDefault(); handlePolishAction('shorten'); }}
              className="text-xs text-white hover:text-yellow-300 px-2 py-1 rounded transition whitespace-nowrap"
              title="선택 텍스트 요약"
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

      {/* Status Bar */}
      <div className="border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-6 py-3 flex justify-between items-center text-sm text-gray-600 dark:text-gray-400">
        <div className="flex gap-6">
          <span>{charCount.toLocaleString()}자 / {charGoal.toLocaleString()}자 (목표)</span>
          <span className="text-xs">
            진행률: {Math.min(Math.round((charCount / charGoal) * 100), 100)}%
          </span>
        </div>
        <div className="flex gap-4 items-center">
          {isSaving && <span className="text-blue-600 dark:text-blue-400">저장 중...</span>}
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
