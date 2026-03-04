'use client';

import { useState, useMemo } from 'react';
import { X, Smartphone } from 'lucide-react';

interface Platform {
  id: string;
  name: string;
  shortName: string;
  headerBg: string;
  headerText: string;
  bg: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  color: string;
  paragraphGap: number;
  indentFirst: boolean;
}

const PLATFORMS: Platform[] = [
  {
    id: 'kakao',
    name: '카카오페이지',
    shortName: '카카오',
    headerBg: '#3c1e7a',
    headerText: '#ffffff',
    bg: '#ffffff',
    fontFamily: '"Noto Sans KR", -apple-system, sans-serif',
    fontSize: 15,
    lineHeight: 1.85,
    color: '#1a1a1a',
    paragraphGap: 12,
    indentFirst: false,
  },
  {
    id: 'naver',
    name: '네이버 시리즈',
    shortName: '네이버',
    headerBg: '#03c75a',
    headerText: '#ffffff',
    bg: '#ffffff',
    fontFamily: '"Noto Serif KR", Georgia, serif',
    fontSize: 15,
    lineHeight: 1.9,
    color: '#1a1a1a',
    paragraphGap: 14,
    indentFirst: false,
  },
  {
    id: 'munpia',
    name: '문피아',
    shortName: '문피아',
    headerBg: '#1a62b7',
    headerText: '#ffffff',
    bg: '#fafaf8',
    fontFamily: '"Noto Serif KR", Georgia, serif',
    fontSize: 14,
    lineHeight: 1.85,
    color: '#2c2c2c',
    paragraphGap: 10,
    indentFirst: true,
  },
  {
    id: 'joara',
    name: '조아라',
    shortName: '조아라',
    headerBg: '#f06400',
    headerText: '#ffffff',
    bg: '#ffffff',
    fontFamily: '"Noto Sans KR", -apple-system, sans-serif',
    fontSize: 14,
    lineHeight: 1.75,
    color: '#333333',
    paragraphGap: 10,
    indentFirst: false,
  },
];

interface WebNovelPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  chapterTitle: string;
  contentJson: Record<string, any> | null;
}

function extractParagraphs(contentJson: Record<string, any> | null): string[] {
  if (!contentJson?.content) return [];
  const paragraphs: string[] = [];

  for (const node of contentJson.content) {
    if (node.type === 'paragraph') {
      if (!node.content || node.content.length === 0) {
        paragraphs.push('');
      } else {
        const text = node.content
          .filter((c: any) => c.type === 'text')
          .map((c: any) => c.text || '')
          .join('');
        paragraphs.push(text);
      }
    } else if (node.type === 'heading' && node.content) {
      const text = node.content
        .filter((c: any) => c.type === 'text')
        .map((c: any) => c.text || '')
        .join('');
      paragraphs.push(text);
    }
  }
  return paragraphs;
}

export default function WebNovelPreviewModal({
  isOpen,
  onClose,
  chapterTitle,
  contentJson,
}: WebNovelPreviewModalProps) {
  const [activePlatform, setActivePlatform] = useState<string>('kakao');

  const platform = PLATFORMS.find((p) => p.id === activePlatform) ?? PLATFORMS[0];
  const paragraphs = useMemo(() => extractParagraphs(contentJson), [contentJson]);

  const fullText = paragraphs.join('');
  const charCountWithSpaces = fullText.length;
  const charCountNoSpaces = fullText.replace(/\s/g, '').length;
  const pageEstimate = Math.max(1, Math.round(charCountNoSpaces / 1000 * 10) / 10);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
          <div className="flex items-center gap-2">
            <Smartphone size={18} className="text-gray-500 dark:text-gray-400" />
            <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">플랫폼 미리보기</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Platform Tabs */}
        <div className="flex gap-1 px-4 pt-3 pb-2 shrink-0">
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              onClick={() => setActivePlatform(p.id)}
              className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition ${
                activePlatform === p.id
                  ? 'text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
              style={
                activePlatform === p.id
                  ? { backgroundColor: p.headerBg }
                  : undefined
              }
            >
              {p.shortName}
            </button>
          ))}
        </div>

        {/* Stats Bar */}
        <div className="flex items-center gap-3 px-5 py-2 text-xs text-gray-400 dark:text-gray-500 border-b border-gray-100 dark:border-gray-800 shrink-0">
          <span>총 <strong className="text-gray-600 dark:text-gray-300">{charCountWithSpaces.toLocaleString()}</strong>자</span>
          <span className="text-gray-200 dark:text-gray-700">|</span>
          <span>공백 제외 <strong className="text-gray-600 dark:text-gray-300">{charCountNoSpaces.toLocaleString()}</strong>자</span>
          <span className="text-gray-200 dark:text-gray-700">|</span>
          <span>약 <strong className="text-gray-600 dark:text-gray-300">{pageEstimate}</strong>페이지</span>
        </div>

        {/* Phone Frame */}
        <div className="flex-1 overflow-hidden px-5 py-4 flex justify-center">
          <div
            className="w-full rounded-[28px] overflow-hidden flex flex-col border-4 border-gray-800 shadow-lg"
            style={{ maxHeight: '520px', backgroundColor: platform.bg }}
          >
            {/* Status Bar */}
            <div
              className="flex items-center justify-between px-4 py-2 shrink-0"
              style={{ backgroundColor: platform.headerBg }}
            >
              <span className="text-[11px] font-semibold" style={{ color: platform.headerText }}>
                9:41
              </span>
              <span
                className="text-[11px] font-bold tracking-tight"
                style={{ color: platform.headerText }}
              >
                {platform.name}
              </span>
              <span className="text-[11px]" style={{ color: platform.headerText }}>
                ●●●
              </span>
            </div>

            {/* Content Area */}
            <div
              className="flex-1 overflow-y-auto"
              style={{ backgroundColor: platform.bg }}
            >
              {/* Chapter Title */}
              <div
                className="px-4 pt-4 pb-2 border-b"
                style={{
                  borderColor: platform.id === 'munpia' ? '#e0ddd8' : '#f0f0f0',
                  backgroundColor: platform.bg,
                }}
              >
                <p
                  className="font-bold"
                  style={{
                    fontFamily: platform.fontFamily,
                    fontSize: platform.fontSize + 2,
                    color: platform.color,
                    lineHeight: 1.4,
                  }}
                >
                  {chapterTitle || '제목 없음'}
                </p>
              </div>

              {/* Paragraphs */}
              <div className="px-4 py-4">
                {paragraphs.length === 0 ? (
                  <p
                    className="text-center py-8"
                    style={{
                      fontFamily: platform.fontFamily,
                      fontSize: platform.fontSize,
                      color: '#aaa',
                    }}
                  >
                    내용이 없습니다
                  </p>
                ) : (
                  paragraphs.map((para, idx) => (
                    <p
                      key={idx}
                      style={{
                        fontFamily: platform.fontFamily,
                        fontSize: platform.fontSize,
                        lineHeight: platform.lineHeight,
                        color: para ? platform.color : 'transparent',
                        marginBottom: para === '' && idx < paragraphs.length - 1 ? platform.paragraphGap / 2 : platform.paragraphGap,
                        textIndent: platform.indentFirst && para ? '1em' : undefined,
                        minHeight: para === '' ? platform.fontSize * platform.lineHeight : undefined,
                        wordBreak: 'keep-all',
                        overflowWrap: 'break-word',
                      }}
                    >
                      {para || '\u00A0'}
                    </p>
                  ))
                )}
              </div>
            </div>

            {/* Bottom Nav */}
            <div
              className="shrink-0 h-10 flex items-center justify-center border-t"
              style={{
                borderColor: platform.id === 'munpia' ? '#e0ddd8' : '#f0f0f0',
                backgroundColor: platform.bg,
              }}
            >
              <span
                className="text-[11px]"
                style={{ fontFamily: platform.fontFamily, color: '#aaa' }}
              >
                ← 이전화 · 다음화 →
              </span>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-[11px] text-gray-300 dark:text-gray-700 pb-3 shrink-0">
          실제 플랫폼 UI와 다를 수 있습니다
        </p>
      </div>
    </div>
  );
}
