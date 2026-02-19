'use client';

import { useEffect, useState, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import EditorToolbar from './EditorToolbar';
import { useEditorStore } from '@/lib/store/editorStore';
import './editor.css';

interface Chapter {
  id: string;
  title: string;
  content_json: Record<string, any>;
  word_count: number;
}

interface EditorProps {
  chapter: Chapter | null;
  onSave: (content: Record<string, any>) => Promise<void>;
  isLoading: boolean;
}

function calculateCharCount(content: string): number {
  return content.replace(/\s/g, '').length;
}

export default function Editor({ chapter, onSave, isLoading }: EditorProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [charCount, setCharCount] = useState(0);
  const { charGoal, focusMode, fontFamily } = useEditorStore();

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
  });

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

      {/* Editor Content */}
      <div className={`flex-1 overflow-y-auto ${focusMode ? 'max-w-2xl mx-auto w-full px-8 py-12' : ''}`}>
        <EditorContent editor={editor} />
      </div>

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
