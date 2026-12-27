import type { ContractDTO, ContractStatus, WorkDayDTO } from '../api/dto';

/** 계약서의 사업주 정보가 안산중앙 기준이라 진천에서는 쓰지 않는다 (서버에서도 막는다) */
export const IS_CONTRACT_AVAILABLE =
  (import.meta.env.VITE_STORE_NAME as string | undefined) !== '진천';

export const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'] as const;

export const STATUS: Record<
  ContractStatus,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'secondary' }
> = {
  waiting: { label: '서명 대기', variant: 'warning' },
  opened: { label: '열람함', variant: 'info' },
  signed: { label: '서명 완료', variant: 'success' },
  locked: { label: '비밀번호 잠김', variant: 'danger' },
  expired: { label: '만료', variant: 'secondary' },
  canceled: { label: '취소', variant: 'secondary' },
};

const DAY_MINUTES = 24 * 60;

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** from 에서 to 까지 (자정을 넘으면 다음 날) */
const between = (from: string, to: string) =>
  (toMinutes(to) - toMinutes(from) + DAY_MINUTES) % DAY_MINUTES;

/** 휴게시간을 뺀 근로시간과 잘못된 점. 서버(contract/schemas.py)와 같은 기준 */
export const checkWorkDay = (day: WorkDayDTO): { minutes: number; error?: string } => {
  if (!day.start || !day.end) return { minutes: 0, error: '시업과 종업을 입력해 주세요.' };
  const length = between(day.start, day.end);
  if (length === 0) return { minutes: 0, error: '시업과 종업이 같습니다.' };
  if (!day.break_start !== !day.break_end)
    return { minutes: length, error: '휴게시간의 시작과 끝을 모두 입력해 주세요.' };

  let rest = 0;
  if (day.break_start && day.break_end) {
    rest = between(day.break_start, day.break_end);
    if (rest === 0 || between(day.start, day.break_start) + rest > length)
      return { minutes: length, error: '휴게시간은 근무시간 안에 있어야 합니다.' };
  }
  const minutes = length - rest;
  const needed = minutes >= 480 ? 60 : minutes >= 240 ? 30 : 0;
  return rest < needed
    ? { minutes, error: `휴게시간이 ${needed}분 이상 필요합니다.` }
    : { minutes };
};

export const formatHours = (minutes: number) => {
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}시간${rest ? ` ${rest}분` : ''}`;
};

/** 2027-01-05 → 2027년 1월 5일 */
export const formatKoreanDate = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
};

/** 2027-01-05T14:30:00 → 2027.01.05 14:30 */
export const formatDateTime = (iso: string) =>
  iso.slice(0, 16).replaceAll('-', '.').replace('T', ' ');

export const formatPeriod = ({
  start_date,
  end_date,
}: Pick<ContractDTO, 'start_date' | 'end_date'>) =>
  start_date
    ? `${start_date.replaceAll('-', '.')} ~ ${end_date?.replaceAll('-', '.') ?? '무기한'}`
    : '-';

const KIND_LABELS = { full: '근로계약서', addendum: '별첨(갱신)', resign: '사직서' } as const;
export const getKindLabel = (kind: ContractDTO['kind']) => KIND_LABELS[kind];

/** 화면 제목에 쓰는 이름 */
export const getDocumentName = (kind: ContractDTO['kind']) =>
  kind === 'resign' ? '사직서' : '근로계약서';

export const getPdfName = (
  { kind, start_date }: Pick<ContractDTO, 'kind' | 'start_date'>,
  name?: string,
) =>
  `${[kind === 'addendum' ? '근로계약서 별첨' : getDocumentName(kind), name, start_date].filter(Boolean).join('_')}.pdf`;
