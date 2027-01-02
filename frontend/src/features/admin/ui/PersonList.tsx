import { useState } from 'react';

import type { ReactNode } from 'react';

import SearchBox from '@/shared/components/ui/SearchBox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { cn } from '@/shared/lib/utils';

export interface Person {
  id: number;
  name: string;
  position: string;
  /** 오른쪽에 짧게 보여줄 내용 */
  note?: ReactNode;
}

interface PersonListProps {
  people: Person[];
  selectedId: number;
  onSelect: (id: number) => void;
}

/** 직원 고르기. 넓은 화면은 목록, 휴대폰은 선택 상자 */
const PersonList = ({ people, selectedId, onSelect }: PersonListProps) => {
  const [search, setSearch] = useState('');
  const visible = people.filter(({ name }) => name.includes(search.trim()));

  return (
    <>
      <Select value={String(selectedId)} onValueChange={(id) => onSelect(Number(id))}>
        <SelectTrigger aria-label="직원" className="w-full lg:hidden">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {people.map(({ id, name, position }) => (
            <SelectItem key={id} value={String(id)}>
              {name} ({position})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <nav
        aria-label="직원"
        className="hidden max-h-[calc(100dvh-13rem)] min-h-80 flex-col self-start overflow-hidden rounded-xl border border-gray-200 lg:sticky lg:top-4 lg:flex"
      >
        <div className="border-b border-gray-200 p-2 [&>div]:w-full">
          <SearchBox label="이름 검색" value={search} onChange={setSearch} />
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
          {visible.map(({ id, name, position, note }) => (
            <li key={id}>
              <button
                type="button"
                aria-current={id === selectedId ? 'true' : undefined}
                onClick={() => onSelect(id)}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2 border-l-4 py-2.5 pr-3 pl-2.5 text-left text-sm transition-colors focus-visible:bg-gray-50 focus-visible:outline-none',
                  id === selectedId
                    ? 'border-l-mega bg-mega-soft'
                    : 'border-l-transparent hover:bg-gray-50',
                )}
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold text-gray-900">{name}</span>{' '}
                  <span className="text-xs text-gray-500">{position}</span>
                </span>
                {note && <span className="shrink-0 text-xs text-gray-600">{note}</span>}
              </button>
            </li>
          ))}
        </ul>
        {visible.length === 0 && (
          <p className="pb-10 text-center text-sm text-muted-foreground">검색 결과가 없습니다.</p>
        )}
      </nav>
    </>
  );
};

export default PersonList;
