import type { RequestKind, RequestStatus, Urgency } from '../api/dto';

export const KIND_LABELS: Record<RequestKind, string> = {
  feature: '새 기능',
  change: '수정',
  bug: '오류',
};

export const URGENCY_LABELS: Record<Urgency, string> = {
  low: '여유',
  normal: '보통',
  urgent: '긴급',
};

export const STATUS: Record<RequestStatus, { label: string; className: string }> = {
  received: { label: '접수 대기', className: 'bg-warning-bg text-warning' },
  reviewing: { label: '검토 중', className: 'bg-ice-soft text-mega' },
  developing: { label: '개발 중', className: 'bg-mega text-white' },
  done: { label: '완료', className: 'bg-gray-100 text-gray-700' },
  hold: { label: '보류', className: 'bg-gray-100 text-gray-700' },
  rejected: { label: '반려', className: 'bg-danger-bg text-danger' },
};

export const needsReason = (status: RequestStatus) => status === 'hold' || status === 'rejected';
/** 완료 예정일을 정하는 상태 */
export const hasDueDate = (status: RequestStatus) =>
  status === 'reviewing' || status === 'developing';

export const MAX_FILES = 5;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** 보낼 수 없는 파일이면 이유 */
export const getFileError = (file: File): string | null => {
  if (file.size === 0) return `${file.name}: 빈 파일은 보낼 수 없습니다.`;
  if (file.size > MAX_FILE_SIZE) return `${file.name}: 10MB 이하만 보낼 수 있습니다.`;
  return null;
};

/** '2027-01-20' → '27.01.20' */
export const formatDay = (value: string) => value.slice(2, 10).replaceAll('-', '.');
/** '2027-01-20T09:05:00' → '01.20 09:05' */
export const formatTime = (value: string) =>
  `${value.slice(5, 10).replace('-', '.')} ${value.slice(11, 16)}`;
