'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, PenLine, MessageCircle, Eye, Palette, Sparkles, ArrowUpDown, AlignLeft } from 'lucide-react';
import { aiChatApi } from '@/lib/api-client';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AIChatPanelProps {
  projectId: string;
  chapterId?: string;
  chapterContent?: string;
  selectedText?: string;
  polishTrigger?: { text: string; action: string; id: number } | null;
}

const quickActions = [
  { label: '이어쓰기', action: 'continue', icon: PenLine, prompt: '현재 내용에 이어서 다음 장면을 써줘.' },
  { label: '문체 피드백', action: 'style_feedback', icon: Palette, prompt: '현재 글의 문체를 분석하고 개선점을 알려줘.' },
  { label: '대화 개선', action: 'dialogue', icon: MessageCircle, prompt: '현재 챕터의 대화 부분을 분석하고 더 자연스러운 대화를 제안해줘.' },
  { label: '장면 묘사', action: 'scene_description', icon: Eye, prompt: '현재 장면의 배경과 분위기를 더 풍부하게 묘사해줘.' },
];

const polishActions = [
  { label: '✨ 다듬기', action: 'polish', icon: Sparkles },
  { label: '↕ 확장', action: 'expand', icon: ArrowUpDown },
  { label: '≡ 요약', action: 'shorten', icon: AlignLeft },
];

export default function AIChatPanel({ projectId, chapterId, chapterContent, selectedText, polishTrigger }: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-trigger polish when polishTrigger changes
  useEffect(() => {
    if (!polishTrigger) return;

    const actionLabels: Record<string, string> = {
      polish: '다듬어줘',
      expand: '확장해줘',
      shorten: '요약해줘',
    };
    const actionLabel = actionLabels[polishTrigger.action] || '다듬어줘';
    const message = `[선택한 텍스트]\n---\n${polishTrigger.text}\n---\n위 텍스트를 ${actionLabel}.`;

    sendMessage(message, polishTrigger.action);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polishTrigger?.id]);

  const sendMessage = async (content: string, action?: string) => {
    if (!content.trim() || isStreaming) return;

    const userMessage: Message = { role: 'user', content };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsStreaming(true);

    // Add empty assistant message for streaming
    setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

    try {
      await aiChatApi.chatStream(
        {
          project_id: projectId,
          chapter_id: chapterId,
          chapter_content: chapterContent,
          message: content,
          action: action,
        },
        (chunk: string) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last.role === 'assistant') {
              updated[updated.length - 1] = { ...last, content: last.content + chunk };
            }
            return updated;
          });
        }
      );
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last.role === 'assistant' && !last.content) {
          updated[updated.length - 1] = { ...last, content: '죄송합니다, 오류가 발생했습니다. 다시 시도해주세요.' };
        }
        return updated;
      });
    } finally {
      setIsStreaming(false);
    }
  };

  const handlePolishAction = (action: string) => {
    if (!selectedText) return;
    const actionLabels: Record<string, string> = {
      polish: '다듬어줘',
      expand: '확장해줘',
      shorten: '요약해줘',
    };
    const actionLabel = actionLabels[action] || '다듬어줘';
    const message = `[선택한 텍스트]\n---\n${selectedText}\n---\n위 텍스트를 ${actionLabel}.`;
    sendMessage(message, action);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              AI 글쓰기 어시스턴트에게 질문하세요
            </p>

            {/* Polish quick actions — only show when text is selected */}
            {selectedText && selectedText.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">선택한 텍스트 편집</p>
                <div className="flex gap-1.5 justify-center flex-wrap">
                  {polishActions.map((pa) => (
                    <button
                      key={pa.action}
                      onClick={() => handlePolishAction(pa.action)}
                      disabled={isStreaming}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-50 dark:bg-violet-900/30 hover:bg-violet-100 dark:hover:bg-violet-900/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 rounded-lg transition disabled:opacity-50"
                    >
                      {pa.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5 truncate px-2">
                  &quot;{selectedText.slice(0, 40)}{selectedText.length > 40 ? '...' : ''}&quot;
                </p>
              </div>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((qa) => (
                <button
                  key={qa.action}
                  onClick={() => sendMessage(qa.prompt, qa.action)}
                  disabled={isStreaming || !chapterId}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg transition disabled:opacity-50"
                >
                  <qa.icon size={14} />
                  {qa.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-lg text-sm whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-violet-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                  }`}
                >
                  {msg.content || (isStreaming && i === messages.length - 1 ? (
                    <span className="inline-block w-2 h-4 bg-gray-400 dark:bg-gray-500 animate-pulse" />
                  ) : '')}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />

            {/* Quick Actions at bottom when conversation exists */}
            {!isStreaming && (
              <div className="space-y-1.5 pt-2">
                {/* Polish actions when text selected */}
                {selectedText && selectedText.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {polishActions.map((pa) => (
                      <button
                        key={pa.action}
                        onClick={() => handlePolishAction(pa.action)}
                        className="flex items-center gap-1 px-2 py-1 text-[11px] bg-violet-50 dark:bg-violet-900/30 hover:bg-violet-100 dark:hover:bg-violet-900/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 rounded transition"
                      >
                        {pa.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {quickActions.map((qa) => (
                    <button
                      key={qa.action}
                      onClick={() => sendMessage(qa.prompt, qa.action)}
                      disabled={!chapterId}
                      className="flex items-center gap-1 px-2 py-1 text-[11px] bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded transition disabled:opacity-50"
                    >
                      <qa.icon size={12} />
                      {qa.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 dark:border-gray-700 p-3">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="질문을 입력하세요..."
            rows={2}
            disabled={isStreaming}
            className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none disabled:opacity-50"
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || isStreaming}
            className="px-3 py-2 bg-violet-600 hover:bg-violet-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg transition self-end"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
