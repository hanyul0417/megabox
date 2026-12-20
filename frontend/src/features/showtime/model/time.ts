import type { ShowItemDTO } from '../api/dto';

/** "HH:MM" → 분 (자정 이후 표기 "25:10" 도 그대로 계산) */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** "25:10" → { text: "01:10", nextDay: true } */
export function formatClock(hhmm: string): { text: string; nextDay: boolean } {
  const total = toMinutes(hhmm);
  const nextDay = total >= 24 * 60;
  const t = total % (24 * 60);
  const text = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  return { text, nextDay };
}

export function todayKey(now = new Date()): string {
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
}

/** "20261222" → "12/22" */
export function formatDateShort(yyyymmdd: string): string {
  return `${Number(yyyymmdd.slice(4, 6))}/${Number(yyyymmdd.slice(6, 8))}`;
}

export type ShowStatus = 'ended' | 'playing' | 'upcoming';

/** 오늘 시간표일 때만 지난/상영중을 구분한다 (nowMinutes 가 null 이면 모두 예정) */
export function showStatus(show: ShowItemDTO, nowMinutes: number | null): ShowStatus {
  if (nowMinutes === null) return 'upcoming';
  if (toMinutes(show.end) <= nowMinutes) return 'ended';
  if (toMinutes(show.start) <= nowMinutes) return 'playing';
  return 'upcoming';
}

export function progressPercent(show: ShowItemDTO, nowMinutes: number): number {
  const start = toMinutes(show.start);
  const end = toMinutes(show.end);
  if (end <= start) return 0;
  return Math.min(100, Math.max(0, ((nowMinutes - start) / (end - start)) * 100));
}

/** 관람등급 배지 */
export function ratingBadge(code: string, name: string): { label: string; className: string } {
  if (code === 'AD01' || name.includes('전체')) {
    return { label: 'ALL', className: 'bg-green-500 text-white' };
  }
  if (code === 'AD02' || name.includes('12')) {
    return { label: '12', className: 'bg-sky-500 text-white' };
  }
  if (code === 'AD03' || name.includes('15')) {
    return { label: '15', className: 'bg-amber-500 text-white' };
  }
  if (code === 'AD04' || name.includes('청소년') || name.includes('19')) {
    return { label: '19', className: 'bg-red-500 text-white' };
  }
  return { label: '?', className: 'bg-gray-400 text-white' };
}

/** 남은 좌석 비율에 따른 색 */
export function seatTone(rest: number, total: number): string {
  if (total <= 0) return 'text-gray-400';
  if (rest === 0) return 'text-red-600 font-semibold';
  if (rest / total <= 0.15) return 'text-orange-600 font-semibold';
  return 'text-gray-500';
}
