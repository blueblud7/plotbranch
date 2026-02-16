'use client';

import { useEffect, useState, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import EditorToolbar from './EditorToolbar';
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

function calculateWordCount(content: string): number {
  return content.trim().split(/\s+/).length;
}

export default function Editor({ chapter, onSave, isLoading }: EditorProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [wordCount, setWordCount] = useState(0);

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
      Placeholder.configure({
        placeholder: '여기에 이야기를 써주세요...',
      }),
    ],
    content: chapter?.content_json || { type: 'doc', content: [] },
    editorProps: {
      attributes: {
        class:
          'prose prose-base max-w-none focus:outline-none px-8 py-6 text-gray-900',
      },
    },
    onUpdate: ({ editor }) => {
      if (editor.isEmpty) {
        setWordCount(0);
      } else {
        const text = editor.getText();
        setWordCount(calculateWordCount(text));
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
    setWordCount(calculateWordCount(editor.getText()));
  }, [chapter, editor]);

  const handleSave = async () => {
    if (!editor || !chapter) return;

    setIsSaving(true);
    try {
      const content = editor.getJSON();
      await onSave(content);
      setLastSaved(new Date());
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !chapter) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white">
        <div className="text-center">
          <p className="text-gray-500 mb-4">챕터를 선택해주세요</p>
          <p className="text-sm text-gray-400">좌측 패널에서 브랜치와 챕터를 선택합니다</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Toolbar */}
      <EditorToolbar editor={editor} onSave={handleSave} isSaving={isSaving} />

      {/* Editor Content */}
      <div className="flex-1 overflow-y-auto">
        <EditorContent editor={editor} />
      </div>

      {/* Status Bar */}
      <div className="border-t border-gray-200 bg-gray-50 px-6 py-3 flex justify-between items-center text-sm text-gray-600">
        <div className="flex gap-6">
          <span>📝 {wordCount.toLocaleString()}자 / 5,000자 (목표)</span>
          <span className="text-xs">
            진행률: {Math.min(Math.round((wordCount / 5000) * 100), 100)}%
          </span>
        </div>
        <div className="flex gap-4 items-center">
          {isSaving && <span className="text-blue-600">저장 중...</span>}
          {lastSaved && !isSaving && (
            <span className="text-xs text-gray-500">
              마지막 저장: {lastSaved.toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
