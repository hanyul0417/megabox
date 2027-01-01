import { useId, useRef, useState } from 'react';

import { findMentionQuery, type MentionQuery } from '../model/mention';

import type { HandoverAdminDTO } from '../api/dto';

import { Textarea } from '@/shared/components/ui/textarea';
import { cn } from '@/shared/lib/utils';
import { useAuthStore } from '@/shared/model/authStore';

interface MentionTextareaProps
  extends Omit<React.ComponentProps<typeof Textarea>, 'value' | 'onChange' | 'ref'> {
  value: string;
  onChange: (value: string) => void;
  admins: HandoverAdminDTO[];
}

/** '@' 를 입력하면 태그할 관리자를 고를 수 있는 입력 칸 */
const MentionTextarea = ({ value, onChange, admins, ...props }: MentionTextareaProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<MentionQuery | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const myId = useAuthStore((state) => state.user?.id);
  const listId = useId();

  const candidates = query
    ? admins.filter((admin) => admin.id !== myId && admin.name.includes(query.keyword))
    : [];
  const isOpen = candidates.length > 0;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
    setQuery(findMentionQuery(e.target.value, e.target.selectionStart));
    setActiveIndex(0);
  };

  const select = (name: string) => {
    const textarea = textareaRef.current;
    if (!textarea || !query) return;
    const before = `${value.slice(0, query.start)}@${name} `;
    onChange(before + value.slice(textarea.selectionStart));
    setQuery(null);
    // 바뀐 내용이 그려진 뒤에 커서를 이름 뒤로 옮긴다
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(before.length, before.length);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isOpen || e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((index) => (index + step + candidates.length) % candidates.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      select(candidates[activeIndex].name);
    } else if (e.key === 'Escape') {
      setQuery(null);
    } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      // 커서가 태그를 벗어날 수 있으므로 닫는다
      setQuery(null);
    }
  };

  return (
    <div className="relative">
      <Textarea
        {...props}
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onClick={() => setQuery(null)}
        onBlur={() => setQuery(null)}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen ? `${listId}-${candidates[activeIndex].id}` : undefined}
      />
      {isOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label="태그할 관리자"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg"
        >
          {candidates.map((admin, i) => (
            <li
              key={admin.id}
              id={`${listId}-${admin.id}`}
              role="option"
              aria-selected={i === activeIndex}
              // 입력 칸의 포커스를 유지한다
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(admin.name)}
              className={cn(
                'cursor-pointer rounded-md px-3 py-2 text-sm text-gray-900 hover:bg-gray-50',
                i === activeIndex && 'bg-ice-soft font-semibold text-mega',
              )}
            >
              {admin.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default MentionTextarea;
