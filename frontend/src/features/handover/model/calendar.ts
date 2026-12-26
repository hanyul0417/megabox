import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ko } from 'date-fns/locale';

import type { HandoverNoteDTO } from '../api/dto';

/** 스케줄 화면과 같은 월요일 시작 */
const WEEK = { weekStartsOn: 1 } as const;

export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const;

export type HandoverView = 'week' | 'month';

export const toKey = (date: Date) => format(date, 'yyyy-MM-dd');

/** 'YYYY-MM-DD' 가 아니거나 없는 날짜면 null */
export const parseKey = (value: string | null): Date | null => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

/** 화면에 보이는 날짜들 — 월간은 앞뒤 달을 포함해 주 단위로 채운다 */
export const getVisibleDays = (view: HandoverView, anchor: Date): Date[] => {
  const [first, last] =
    view === 'week' ? [anchor, anchor] : [startOfMonth(anchor), endOfMonth(anchor)];
  return eachDayOfInterval({ start: startOfWeek(first, WEEK), end: endOfWeek(last, WEEK) });
};

export const getPeriodLabel = (view: HandoverView, anchor: Date): string => {
  if (view === 'month') return format(anchor, 'yyyy년 M월');
  const start = startOfWeek(anchor, WEEK);
  const end = endOfWeek(anchor, WEEK);
  return `${format(start, 'yyyy년 M월 d일')} – ${format(end, start.getMonth() === end.getMonth() ? 'd일' : 'M월 d일')}`;
};

export const formatDay = (date: Date) => format(date, 'M월 d일 EEEE', { locale: ko });

export const getWeekdayColor = (date: Date) =>
  date.getDay() === 0 ? 'text-red-500' : date.getDay() === 6 ? 'text-blue-500' : 'text-gray-500';

/** 아직 처리할 중요 글이 맨 위, 나머지는 최신순 */
const compareNotes = (a: HandoverNoteDTO, b: HandoverNoteDTO) => {
  const urgent = (note: HandoverNoteDTO) => Number(note.is_important && !note.completed_at);
  return urgent(b) - urgent(a) || b.id - a.id;
};

export const groupByDate = (notes: HandoverNoteDTO[]): Map<string, HandoverNoteDTO[]> => {
  const groups = new Map<string, HandoverNoteDTO[]>();
  for (const note of [...notes].sort(compareNotes)) {
    groups.set(note.handover_date, [...(groups.get(note.handover_date) ?? []), note]);
  }
  return groups;
};
