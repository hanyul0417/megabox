import type { AuditLogDTO } from '../api/dto';

const EVENT_LABELS: Record<string, string> = {
  USER_REGISTERED: '가입 신청',
  USER_APPROVED: '가입 승인',
  USER_REJECTED: '가입 거절',
  USER_SUSPENDED: '계정 정지',
  USER_UNSUSPENDED: '계정 정지 해제',
  ADMIN_USER_CREATED: '직원 추가',
  ADMIN_USER_UPDATED: '직원 정보 수정',
  ADMIN_USER_AVATAR_UPDATED: '프로필 사진 변경',
  ADMIN_USER_AVATAR_DELETED: '프로필 사진 삭제',
  ADMIN_USER_SOFT_DELETED: '직원 삭제',
  ADMIN_USER_RESTORED: '직원 복구',
  ADMIN_USER_PURGED: '직원 완전 삭제',
  ADMIN_WAGE_BULK_UPDATED: '시급 일괄 변경',
  PASSWORD_CHANGED: '비밀번호 변경',
  CONTRACT_DELETED: '계약서 삭제',
};

/** 직원 정보 수정에서 바뀐 항목 */
const FIELD_LABELS: Record<string, string> = {
  name: '이름',
  position: '직급',
  gender: '성별',
  birth_date: '생년월일',
  ssn: '주민등록번호',
  password: '비밀번호',
  phone: '연락처',
  email: '이메일',
  is_active: '재직 상태',
  bank_name: '은행',
  account_number: '계좌번호',
  hire_date: '입사일',
  retire_date: '퇴사일',
  unavailable_days: '고정 휴무',
  unavailable_times: '고정 휴무',
  health_cert_expire: '보건증 만료일',
  annual_leave_hours: '연차 시간',
  weekend_dayoff_limit: '주말 휴무 한도',
  employment_reported: '입사신고',
  insure_hire_month: '입사월 4대보험',
};

const formatWon = (value: unknown) => `${Number(value).toLocaleString('ko-KR')}원`;

export const getEventLabel = (eventType: string) => EVENT_LABELS[eventType] ?? eventType;

/** 작업 이름만으로 알 수 없는 내용. 없으면 빈 글자 */
export const describeDetails = ({ event_type, details }: AuditLogDTO): string => {
  if (!details) return '';
  if (event_type === 'ADMIN_USER_UPDATED') {
    const { fields, wage } = details as { fields?: string[]; wage?: [number, number] };
    return (fields ?? [])
      .map((field) =>
        field === 'wage' && wage
          ? `시급 ${formatWon(wage[0])} → ${formatWon(wage[1])}`
          : (FIELD_LABELS[field] ?? field),
      )
      .join(', ');
  }
  if (event_type === 'ADMIN_WAGE_BULK_UPDATED') {
    return `${details.zero_only ? '시급 미설정 직원' : '전체 직원'} ${Number(details.updated_count)}명 → ${formatWon(details.wage)}`;
  }
  if (event_type === 'ADMIN_USER_PURGED') return `아이디 ${String(details.purged_username)}`;
  return typeof details.reason === 'string' ? details.reason : '';
};
