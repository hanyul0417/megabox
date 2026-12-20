import { Bold, ChevronDown, Italic, Strikethrough, Underline } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { TEXT_COLORS, htmlToRichText, richTextToHtml } from '../model/richText';

import { cn } from '@/shared/lib/utils';

/** 편집기를 비우거나 다른 글로 채울 때마다 새 객체를 넘긴다 */
export interface RichTextSeed {
  value: string;
}

interface RichTextEditorProps {
  seed: RichTextSeed;
  onChange: (value: string) => void;
  onImageFiles?: (files: File[]) => void;
  placeholder?: string;
  isEmpty?: boolean;
  disabled?: boolean;
}

// document.execCommand / queryCommandState 는 표준상 deprecated 표시가 있지만
// 대체 API 가 없고 모든 주요 브라우저(모바일 포함)가 지원하므로 그대로 사용한다.

// 본문 기본 글자색 — 팔레트에 없으므로 저장 시 "색 없음"으로 처리된다
const DEFAULT_COLOR = '#374151';

type FormatCommand = 'bold' | 'italic' | 'underline' | 'strikeThrough';

const FORMAT_BUTTONS: { command: FormatCommand; label: string; Icon: typeof Bold }[] = [
  { command: 'bold', label: '굵게 (Ctrl+B)', Icon: Bold },
  { command: 'italic', label: '기울임 (Ctrl+I)', Icon: Italic },
  { command: 'underline', label: '밑줄 (Ctrl+U)', Icon: Underline },
  { command: 'strikeThrough', label: '취소선', Icon: Strikethrough },
];

export function RichTextEditor({
  seed,
  onChange,
  onImageFiles,
  placeholder,
  isEmpty,
  disabled,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const [active, setActive] = useState<Record<FormatCommand, boolean>>({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
  });
  const [colorOpen, setColorOpen] = useState(false);
  const [currentColor, setCurrentColor] = useState<string>(DEFAULT_COLOR);

  // seed 가 바뀌면 편집기 내용을 교체 (입력 중에는 DOM 을 건드리지 않는다)
  useLayoutEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = richTextToHtml(seed.value);
  }, [seed]);

  const emitChange = useCallback(() => {
    if (editorRef.current) onChange(htmlToRichText(editorRef.current));
  }, [onChange]);

  // 커서 위치 기억 + 툴바 활성 상태 갱신
  useEffect(() => {
    const onSelectionChange = () => {
      const editor = editorRef.current;
      const sel = document.getSelection();
      if (!editor || !sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (!editor.contains(range.commonAncestorContainer)) return;
      savedRange.current = range.cloneRange();
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
      });
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, []);

  // 툴바를 누른 뒤에도 원래 선택 영역에 적용되도록 복원
  const restoreSelection = () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (document.activeElement !== editor) editor.focus();
    const sel = document.getSelection();
    if (sel && savedRange.current) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
  };

  const runCommand = (command: string, value?: string) => {
    if (disabled) return;
    restoreSelection();
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(command, false, value);
    emitChange();
    setActive((prev) =>
      command in prev ? { ...prev, [command]: document.queryCommandState(command) } : prev,
    );
  };

  const applyColor = (color: string) => {
    runCommand('foreColor', color);
    setCurrentColor(color);
    setColorOpen(false);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const images = Array.from(e.clipboardData.items)
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => !!f);
    e.preventDefault();
    if (images.length > 0) {
      onImageFiles?.(images);
      return;
    }
    // 다른 곳의 서식·HTML 은 가져오지 않고 글자만 붙여넣는다
    const text = e.clipboardData.getData('text/plain');
    if (text) document.execCommand('insertText', false, text);
    emitChange();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const images = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (images.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      onImageFiles?.(images);
      return;
    }
    // 글자 이외(HTML 조각 등) 드롭은 막는다
    if (!Array.from(e.dataTransfer.types).includes('text/plain')) e.preventDefault();
  };

  // 툴바 버튼은 눌러도 편집기 포커스·선택 영역을 잃지 않도록 mousedown 기본 동작을 막는다
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div
      className={cn(
        'rounded-xl border border-input transition-all focus-within:ring-2 focus-within:ring-mega-secondary/30 focus-within:border-mega-secondary/50',
        disabled && 'opacity-60',
      )}
    >
      {/* 서식 툴바 */}
      <div className="flex items-center gap-0.5 border-b border-gray-100 px-1.5 py-1">
        {FORMAT_BUTTONS.map(({ command, label, Icon }) => (
          <button
            key={command}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active[command]}
            disabled={disabled}
            onMouseDown={keepFocus}
            onClick={() => runCommand(command)}
            className={cn(
              'flex size-8 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 disabled:opacity-40',
              active[command] && 'bg-mega-secondary/10 text-mega-secondary',
            )}
          >
            <Icon className="size-4" />
          </button>
        ))}

        <span className="mx-1 h-5 w-px bg-gray-200" />

        {/* 글자색 */}
        <div className="relative">
          <button
            type="button"
            title="글자색"
            aria-label="글자색"
            aria-expanded={colorOpen}
            disabled={disabled}
            onMouseDown={keepFocus}
            onClick={() => setColorOpen((v) => !v)}
            className="flex h-8 items-center gap-0.5 rounded-lg px-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 disabled:opacity-40"
          >
            <span className="flex flex-col items-center leading-none">
              <span className="text-sm font-semibold">가</span>
              <span
                className="mt-0.5 h-1 w-4 rounded-full"
                style={{ backgroundColor: currentColor }}
              />
            </span>
            <ChevronDown className="size-3" />
          </button>

          {colorOpen && (
            <>
              {/* 바깥 클릭 시 닫기 */}
              <div
                className="fixed inset-0 z-10"
                onMouseDown={keepFocus}
                onClick={() => setColorOpen(false)}
              />
              <div className="absolute left-0 top-full z-20 mt-1 flex gap-1.5 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
                <button
                  type="button"
                  title="기본색"
                  aria-label="기본색"
                  onMouseDown={keepFocus}
                  onClick={() => applyColor(DEFAULT_COLOR)}
                  className="size-6 rounded-full border-2 border-gray-200 hover:scale-110 transition-transform"
                  style={{ backgroundColor: DEFAULT_COLOR }}
                />
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    aria-label={c.label}
                    onMouseDown={keepFocus}
                    onClick={() => applyColor(c.value)}
                    className={cn(
                      'size-6 rounded-full border-2 hover:scale-110 transition-transform',
                      currentColor === c.value ? 'border-gray-700' : 'border-white',
                    )}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 본문 편집 영역 */}
      <div className="relative">
        <div
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-label="내용"
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emitChange}
          onBlur={emitChange}
          onPaste={handlePaste}
          onDrop={handleDrop}
          onDragOver={(e) => {
            if (Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault();
          }}
          className="min-h-[180px] w-full whitespace-pre-wrap break-words px-3 py-2.5 text-sm leading-relaxed text-gray-700 focus:outline-none"
        />
        {isEmpty && placeholder && (
          <div className="pointer-events-none absolute left-3 top-2.5 text-sm text-gray-400">
            {placeholder}
          </div>
        )}
      </div>
    </div>
  );
}
