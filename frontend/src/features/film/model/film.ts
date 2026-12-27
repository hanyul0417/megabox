import type { FilmDTO } from '../api/dto';

const DAY = 24 * 60 * 60 * 1000;
/** KDM 만료 며칠 전부터 알리는지 */
const KDM_WARNING_DAYS = 3;

/** 6750 → '1:52:30' */
export const formatDuration = (seconds: number | null): string => {
  if (seconds === null) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return `${hours}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
};

/** '1:52:30', '1:52'(시:분), '112'(분) → 초. 빈칸은 null, 잘못된 값은 undefined */
export const parseDuration = (text: string): number | null | undefined => {
  const value = text.trim();
  if (value === '') return null;
  const match = /^(\d):([0-5]?\d)(?::([0-5]?\d))?$/.exec(value);
  const seconds = match
    ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] ?? 0)
    : /^\d{1,3}$/.test(value)
      ? Number(value) * 60
      : 0;
  return seconds > 0 && seconds < 36_000 ? seconds : undefined;
};

export type KdmStatus = 'none' | 'unset' | 'before' | 'valid' | 'soon' | 'expired';

export const getKdmStatus = (
  { has_kdm, kdm_start, kdm_end }: Pick<FilmDTO, 'has_kdm' | 'kdm_start' | 'kdm_end'>,
  now: Date,
): KdmStatus => {
  if (!has_kdm) return 'none';
  if (!kdm_start && !kdm_end) return 'unset';
  if (kdm_end) {
    const left = new Date(kdm_end).getTime() - now.getTime();
    if (left <= 0) return 'expired';
    if (left <= KDM_WARNING_DAYS * DAY) return 'soon';
  }
  return kdm_start && new Date(kdm_start) > now ? 'before' : 'valid';
};

/** '2027-01-20T23:59:00' → '1.20 23:59' */
export const formatKdmTime = (value: string) =>
  `${Number(value.slice(5, 7))}.${Number(value.slice(8, 10))} ${value.slice(11, 16)}`;

/** 대시보드 순서 — KDM 이 만료됐거나 곧 만료되는 영화를 먼저, 나머지는 목록 순서 그대로 */
export const sortByKdmAlert = (films: FilmDTO[], now: Date): FilmDTO[] => {
  const rank = (film: FilmDTO) => {
    const status = getKdmStatus(film, now);
    return status === 'expired' ? 0 : status === 'soon' ? 1 : 2;
  };
  return [...films].sort((a, b) => rank(a) - rank(b));
};

export const formatCookie = (count: number | null) =>
  count === null ? '' : count === 0 ? '없음' : `${count}개`;

export const FORMAT_LABELS = { '': '', scope: '스코프', flat: '플랫' } as const;
