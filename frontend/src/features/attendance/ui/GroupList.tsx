import { useState } from 'react';

import { formatHours, needsCheck, sumHours } from '../model/record';

import type { AttendanceGroup } from '../model/record';

import SearchBox from '@/shared/components/ui/SearchBox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { cn } from '@/shared/lib/utils';

interface GroupListProps {
  label: string;
  groups: AttendanceGroup[];
  /** 묶음 안의 기록을 세는 말 (일 / 명) */
  unit: string;
  /** 있으면 검색창을 보여준다 */
  searchLabel?: string;
  selectedKey: string;
  onSelect: (key: string) => void;
}

/** 직원이나 날짜 고르기. 넓은 화면은 목록, 휴대폰은 선택 상자 */
const GroupList = ({ label, groups, unit, searchLabel, selectedKey, onSelect }: GroupListProps) => {
  const [search, setSearch] = useState('');
  const now = new Date();
  const visible = groups.filter(({ title }) => title.includes(search.trim()));

  return (
    <>
      <Select value={selectedKey} onValueChange={onSelect}>
        <SelectTrigger aria-label={label} className="w-full lg:hidden">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {groups.map(({ key, title, position, records }) => (
            <SelectItem key={key} value={key}>
              {title} {position && `(${position}) `}· {records.length}
              {unit}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <nav
        aria-label={label}
        className="hidden max-h-[calc(100dvh-16rem)] min-h-80 flex-col self-start overflow-hidden rounded-xl border border-gray-200 lg:flex"
      >
        {searchLabel && (
          <div className="border-b border-gray-200 p-2 [&>div]:w-full">
            <SearchBox label={searchLabel} value={search} onChange={setSearch} />
          </div>
        )}
        <ul className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
          {visible.map(({ key, title, position, records }) => {
            const isActive = key === selectedKey;
            const checkCount = records.filter((record) => needsCheck(record, now)).length;
            return (
              <li key={key}>
                <button
                  type="button"
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => onSelect(key)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-2 border-l-4 py-2.5 pr-3 pl-2.5 text-left text-sm transition-colors focus-visible:bg-gray-50 focus-visible:outline-none',
                    isActive
                      ? 'border-l-mega bg-mega-soft'
                      : 'border-l-transparent hover:bg-gray-50',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-semibold text-gray-900">{title}</span>{' '}
                    <span className="text-xs text-gray-500">{position}</span>
                  </span>
                  {checkCount > 0 && (
                    <span
                      aria-label={`확인 필요 ${checkCount}건`}
                      className="size-1.5 shrink-0 rounded-full bg-red-500"
                    />
                  )}
                  <span className="shrink-0 text-xs text-gray-600 tabular-nums">
                    {records.length}
                    {unit} · {formatHours(sumHours(records).total)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {visible.length === 0 && (
          <p className="pb-10 text-center text-sm text-muted-foreground">검색 결과가 없습니다.</p>
        )}
      </nav>
    </>
  );
};

export default GroupList;
