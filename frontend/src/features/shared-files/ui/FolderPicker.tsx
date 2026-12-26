import { Check, Folder, FolderPlus } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { useSharedFoldersQuery } from '../api/queries';

import FolderNameDialog from './FolderNameDialog';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

interface FolderPickerProps {
  /** null 이면 미분류 */
  value: number | null;
  onChange: (folderId: number | null) => void;
  disabled?: boolean;
}

/** 스크롤 목록에서 폴더 선택 + 새 폴더 만들기 (만들면 바로 선택된다). 넓은 화면에서는 옆 칸 높이에 맞춘다 */
const FolderPicker = ({ value, onChange, disabled }: FolderPickerProps) => {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const { data: folders = [] } = useSharedFoldersQuery();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // 선택된 폴더가 가려져 있으면 목록 안에서만 스크롤한다 (scrollIntoView 는 페이지까지 움직임)
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>('[data-selected=true]');
    if (!list || !item) return;
    const listBox = list.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    if (itemBox.top < listBox.top) list.scrollTop -= listBox.top - itemBox.top;
    else if (itemBox.bottom > listBox.bottom) list.scrollTop += itemBox.bottom - listBox.bottom;
  }, [value, folders.length]);

  return (
    <div className="flex h-full flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span id={id} className="text-sm leading-none font-medium">
          폴더
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-my-[11px]"
          onClick={() => setIsCreateOpen(true)}
          disabled={disabled}
        >
          <FolderPlus className="size-4" />새 폴더
        </Button>
      </div>

      <div className="relative min-h-0 flex-1 rounded-xl border border-gray-200">
        <div
          ref={listRef}
          role="radiogroup"
          aria-labelledby={id}
          className="max-h-56 space-y-0.5 overflow-y-auto p-1.5 lg:absolute lg:inset-0 lg:max-h-none"
        >
          {[{ id: null, name: '미분류' }, ...folders].map((folder) => {
            const isSelected = folder.id === value;
            return (
              <label
                key={folder.id ?? 'none'}
                data-selected={isSelected}
                className={cn(
                  'relative flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors',
                  'has-focus-visible:ring-2 has-focus-visible:ring-ring/40 has-focus-visible:ring-inset',
                  isSelected
                    ? 'bg-mega/5 font-semibold text-mega'
                    : 'text-gray-700 hover:bg-gray-50',
                  disabled && 'pointer-events-none opacity-50',
                )}
              >
                <input
                  type="radio"
                  name={id}
                  className="sr-only"
                  checked={isSelected}
                  onChange={() => onChange(folder.id)}
                  disabled={disabled}
                />
                <Folder className="size-4 shrink-0 text-mega-secondary" />
                <span className="break-anywhere min-w-0 flex-1">{folder.name}</span>
                {isSelected && <Check className="size-4 shrink-0" />}
              </label>
            );
          })}
        </div>
      </div>

      {isCreateOpen && (
        <FolderNameDialog
          onSaved={(folder) => onChange(folder.id)}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </div>
  );
};

export default FolderPicker;
