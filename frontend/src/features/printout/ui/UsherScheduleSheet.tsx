import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';

import { formatTime, getActionTime } from '../model/usherSchedule';

import type { UsherDay, UsherRow } from '../model/usherSchedule';

import { cn } from '@/shared/lib/utils';

/** 머리글을 뺀, 줄이 들어갈 높이와 한 줄의 최대 높이 (mm) */
const BODY_HEIGHT = 179;
const MAX_ROW_HEIGHT = 7;

const GRID =
  'grid grid-cols-[3.1em_3.6em_2.1em_minmax(0,1fr)] items-center gap-x-[0.4em] px-[0.4em] whitespace-nowrap';

const STORE_NAME = (import.meta.env.VITE_STORE_NAME as string | undefined) ?? '';

const getHour = (row: UsherRow) => Math.floor(getActionTime(row) / 60);

/** 어셔 스케줄 한 장 (A4 반쪽). 왼쪽 단을 위에서 아래로 채운 뒤 오른쪽 단으로 이어진다 */
const UsherScheduleSheet = ({ day }: { day: UsherDay }) => {
  const { date, rows, showCount } = day;
  const perColumn = Math.ceil(rows.length / 2);
  const rowHeight = Math.min(MAX_ROW_HEIGHT, BODY_HEIGHT / perColumn);
  const columns = [rows.slice(0, perColumn), rows.slice(perColumn)];

  const renderRow = (row: UsherRow, index: number, column: UsherRow[]) => {
    const isEnd = row.openAt !== null;
    const isNewHour = index > 0 && getHour(row) !== getHour(column[index - 1]);
    return (
      <li
        key={row.key}
        className={cn(
          GRID,
          'border-t tabular-nums',
          isNewHour ? 'border-gray-500' : 'border-gray-200',
          isEnd && 'bg-ice-soft',
          row.isAdult && 'text-[#e00000]',
        )}
        style={{ height: `${rowHeight}mm` }}
      >
        <span className={isEnd ? undefined : 'font-bold'}>{formatTime(row.time)}</span>
        <span className="text-[1.12em] font-extrabold">
          {row.openAt !== null && formatTime(row.openAt)}
        </span>
        <span className="font-bold">{row.hall}</span>
        <span className="truncate font-medium tracking-tight">{row.movie}</span>
      </li>
    );
  };

  return (
    <div className="flex h-full flex-col leading-none">
      <header className="flex h-[12mm] items-start justify-between">
        <div className="flex items-baseline gap-[2.5mm]">
          <strong className="text-[7mm] font-extrabold tracking-tight">
            {format(parseISO(date), 'M.d')}
          </strong>
          <span className="text-[4mm] font-bold">
            {format(parseISO(date), 'EEEE', { locale: ko })}
          </span>
        </div>
        <div className="space-y-[1.2mm] text-right">
          <p className="text-[3.8mm] font-bold">어셔 스케줄</p>
          <p className="text-[2.6mm] text-gray-500">
            {STORE_NAME} · 총 {showCount}회
          </p>
        </div>
      </header>
      <div
        className="grid grid-cols-2 gap-x-[4mm]"
        style={{ fontSize: `${Math.min(3.9, rowHeight * 0.64)}mm` }}
      >
        {columns.map((column, index) => (
          <div key={index}>
            <div className={cn(GRID, 'h-[6mm] rounded-[1mm] bg-mega font-semibold text-white')}>
              {['시작/종료', '문 열기', '관', '영화명'].map((label) => (
                <span key={label} className="text-[0.8em] tracking-tight">
                  {label}
                </span>
              ))}
            </div>
            <ul className="[&>li:first-child]:border-t-0">{column.map(renderRow)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UsherScheduleSheet;
