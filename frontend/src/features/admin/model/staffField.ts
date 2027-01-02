import { POSITIONS } from './staff';

import type { AdminUserDTO, UpdateAdminUserRequestDTO } from '../api/dto';

type FieldKey = Exclude<
  keyof UpdateAdminUserRequestDTO,
  'unavailable_days' | 'unavailable_times' | 'is_active'
>;

export interface StaffField {
  key: FieldKey | 'is_active' | 'username';
  label: string;
  type: 'text' | 'date' | 'number' | 'phone' | 'ssn' | 'email' | 'password' | 'choice';
  options?: readonly (readonly [value: string, label: string])[];
  required?: boolean;
  maxLength?: number;
  minLength?: number;
  unit?: string;
  step?: string;
  /** 비어 있을 때 보여줄 말 */
  emptyText?: string;
  /** 입력칸 아래 설명 */
  hint?: string;
}

/** 입력칸의 값. 숫자와 예/아니오도 문자열로 다룬다 */
export type Draft = Partial<Record<StaffField['key'], string>>;

export const PROFILE_FIELDS: StaffField[] = [
  { key: 'name', label: '이름', type: 'text', required: true, minLength: 2, maxLength: 10 },
  {
    key: 'position',
    label: '직급',
    type: 'choice',
    options: POSITIONS.map((position) => [position, position]),
    required: true,
  },
  {
    key: 'gender',
    label: '성별',
    type: 'choice',
    options: [
      ['남', '남'],
      ['여', '여'],
    ],
  },
  { key: 'birth_date', label: '생년월일', type: 'date' },
  { key: 'ssn', label: '주민등록번호', type: 'ssn' },
];

export const CONTACT_FIELDS: StaffField[] = [
  { key: 'phone', label: '전화번호', type: 'phone' },
  { key: 'email', label: '이메일', type: 'email', maxLength: 100 },
  { key: 'bank_name', label: '은행', type: 'text', maxLength: 50 },
  { key: 'account_number', label: '계좌번호', type: 'text', maxLength: 50 },
];

export const WORK_FIELDS: StaffField[] = [
  {
    key: 'is_active',
    label: '재직 상태',
    type: 'choice',
    options: [
      ['true', '재직'],
      ['false', '퇴사'],
    ],
    required: true,
  },
  { key: 'hire_date', label: '입사일', type: 'date' },
  { key: 'retire_date', label: '퇴사일', type: 'date' },
  { key: 'wage', label: '시급', type: 'number', unit: '원', emptyText: '미설정' },
  {
    key: 'annual_leave_hours',
    label: '소정근로시간',
    type: 'number',
    unit: '시간',
    step: '0.01',
    required: true,
  },
  { key: 'health_cert_expire', label: '보건증 만료일', type: 'date' },
  {
    key: 'weekend_dayoff_limit',
    label: '주말·공휴일 휴무 한도',
    type: 'number',
    unit: '회',
    emptyText: '기본값 사용',
    hint: '비우면 근무 설정의 기본값, 0이면 무제한',
  },
  {
    key: 'employment_reported',
    label: '입사신고',
    type: 'choice',
    options: [
      ['true', '완료'],
      ['false', '미완료'],
    ],
    required: true,
  },
  {
    key: 'insure_hire_month',
    label: '입사월 4대보험',
    type: 'choice',
    options: [
      ['false', '면제'],
      ['true', '납부'],
    ],
    required: true,
    hint: '면제면 입사한 달에는 고용보험만 공제합니다',
  },
];

export const PASSWORD_FIELD: StaffField = {
  key: 'password',
  label: '비밀번호',
  type: 'password',
  required: true,
  minLength: 4,
};

// ── 변환 ──────────────────────────────────────────────────

const toText = (user: AdminUserDTO, { key }: StaffField) => {
  const value = key === 'password' ? undefined : user[key];
  // 시급 0 은 아직 정하지 않았다는 뜻이다
  if (value === null || value === undefined || (key === 'wage' && value === 0)) return '';
  return String(value);
};

export const toDraft = (user: AdminUserDTO, fields: StaffField[]): Draft =>
  Object.fromEntries(fields.map((field) => [field.key, toText(user, field)]));

const BOOLEAN_KEYS: StaffField['key'][] = ['is_active', 'employment_reported', 'insure_hire_month'];

const toValue = ({ key, type }: StaffField, text: string) => {
  if (BOOLEAN_KEYS.includes(key)) return text === 'true';
  if (text === '') return key === 'wage' ? 0 : null;
  return type === 'number' ? Number(text) : text;
};

/** 바뀐 항목만 보낸다 */
export const getChanges = (
  user: AdminUserDTO,
  fields: StaffField[],
  draft: Draft,
): UpdateAdminUserRequestDTO =>
  Object.fromEntries(
    fields
      .map((field) => [field, (draft[field.key] ?? '').trim()] as const)
      .filter(([field, text]) => text !== toText(user, field))
      .map(([field, text]) => [field.key, toValue(field, text)]),
  );

/** 첫 번째로 잘못된 항목의 안내. 문제가 없으면 null */
export const validateDraft = (fields: StaffField[], draft: Draft): string | null => {
  for (const { key, label, type, required, minLength } of fields) {
    const text = (draft[key] ?? '').trim();
    if (!text) {
      if (required) return `${label}: 비워 둘 수 없습니다.`;
      continue;
    }
    if (minLength && text.length < minLength) return `${label}: ${minLength}자 이상 입력하세요.`;
    if (type === 'ssn' && text.replace(/\D/g, '').length !== 13) {
      return `${label}: 숫자 13자리를 입력하세요.`;
    }
    if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
      return `${label}: 올바른 주소를 입력하세요.`;
    }
    if (type === 'number') {
      const value = Number(text);
      if (!Number.isFinite(value) || value < 0) return `${label}: 0 이상의 숫자를 입력하세요.`;
      if (key !== 'annual_leave_hours' && !Number.isInteger(value)) {
        return `${label}: 소수점 없이 입력하세요.`;
      }
      // DB 는 99.99 까지 저장한다
      if (key === 'annual_leave_hours' && value >= 100) return `${label}: 100보다 작아야 합니다.`;
    }
  }
  return null;
};

/** 입력하는 동안 하이픈을 넣는다 */
export const formatInput = (type: StaffField['type'], text: string) => {
  const digits = text.replace(/\D/g, '');
  if (type === 'ssn') {
    return digits.length > 6 ? `${digits.slice(0, 6)}-${digits.slice(6, 13)}` : digits;
  }
  if (type === 'phone') {
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  }
  return text;
};

/** 고치지 않을 때 보여줄 글자 */
export const formatField = (user: AdminUserDTO, field: StaffField) => {
  const text = toText(user, field);
  if (!text) return field.emptyText ?? '-';
  if (field.key === 'weekend_dayoff_limit' && text === '0') return '무제한';
  if (field.type === 'choice') {
    return field.options?.find(([value]) => value === text)?.[1] ?? text;
  }
  if (field.type === 'date') return text.replaceAll('-', '.');
  if (field.type === 'number') return `${Number(text).toLocaleString('ko-KR')}${field.unit ?? ''}`;
  return text;
};

/** 뒷자리는 첫 숫자만 보인다 */
export const maskSsn = (ssn: string) => ssn.replace(/^(\d{6})-?(\d)\d*$/, '$1-$2******');
