'use client';

import { Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading2,
  Heading3,
  Quote,
  List,
  ListOrdered,
  Save,
} from 'lucide-react';
import { useEditorStore } from '@/lib/store/editorStore';

interface EditorToolbarProps {
  editor: Editor | null;
  onSave: () => Promise<void>;
  isSaving: boolean;
}

export default function EditorToolbar({ editor, onSave, isSaving }: EditorToolbarProps) {
  const focusMode = useEditorStore((s) => s.focusMode);

  if (!editor) return null;

  const buttonClass = (isActive: boolean) =>
    `p-2 rounded transition ${
      isActive
        ? 'bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-400'
        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
    }`;

  return (
    <div
      className={`border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-6 py-3 transition-opacity duration-300 ${
        focusMode ? 'opacity-0 hover:opacity-100' : ''
      }`}
    >
      <div className="flex items-center gap-2 flex-wrap">
        {/* Text Formatting */}
        <div className="flex gap-1 border-r border-gray-200 dark:border-gray-700 pr-2">
          <button
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={buttonClass(editor.isActive('bold'))}
            title="Bold (Ctrl+B)"
          >
            <Bold size={18} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={buttonClass(editor.isActive('italic'))}
            title="Italic (Ctrl+I)"
          >
            <Italic size={18} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={buttonClass(editor.isActive('underline'))}
            title="Underline (Ctrl+U)"
          >
            <Underline size={18} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={buttonClass(editor.isActive('strike'))}
            title="Strikethrough"
          >
            <Strikethrough size={18} />
          </button>
        </div>

        {/* Headings */}
        <div className="flex gap-1 border-r border-gray-200 dark:border-gray-700 pr-2">
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={buttonClass(editor.isActive('heading', { level: 2 }))}
            title="Heading 2"
          >
            <Heading2 size={18} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={buttonClass(editor.isActive('heading', { level: 3 }))}
            title="Heading 3"
          >
            <Heading3 size={18} />
          </button>
        </div>

        {/* Lists & Quotes */}
        <div className="flex gap-1 border-r border-gray-200 dark:border-gray-700 pr-2">
          <button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={buttonClass(editor.isActive('bulletList'))}
            title="Bullet List"
          >
            <List size={18} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={buttonClass(editor.isActive('orderedList'))}
            title="Ordered List"
          >
            <ListOrdered size={18} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={buttonClass(editor.isActive('blockquote'))}
            title="Quote"
          >
            <Quote size={18} />
          </button>
        </div>

        {/* Save */}
        <button
          onClick={onSave}
          disabled={isSaving}
          className="ml-auto px-4 py-2 bg-accent-600 hover:bg-accent-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg flex items-center gap-2 transition"
        >
          <Save size={18} />
          {isSaving ? '저장 중...' : '저장'}
        </button>
      </div>
    </div>
  );
}
