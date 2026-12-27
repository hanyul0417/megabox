import { z } from 'zod';

// ── 로그인 스키마 ─────────────────────────────────────────────────────────
const loginSchema = z.object({
  username: z.string().min(3, { message: '아이디를 입력해주세요' }),
  password: z.string().min(4, { message: '비밀번호를 입력해주세요' }),
});

export default loginSchema;
export type LoginSchemaType = z.infer<typeof loginSchema>;

// ── 회원가입 스키마 (Step 별) ─────────────────────────────────────────────

const passwordSchema = z
  .string()
  .min(8, '비밀번호는 8자 이상이어야 합니다.')
  .regex(/[A-Z]/, '영문 대문자를 포함해야 합니다.')
  .regex(/[0-9]/, '숫자를 포함해야 합니다.')
  .regex(/[!@#$%^&*]/, '특수문자(!@#$%^&*)를 포함해야 합니다.');

/** 만 14세 이상인지 (YYYY-MM-DD) */
const isOldEnough = (birthDate: string) => {
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 14);
  return new Date(`${birthDate}T00:00:00`) <= limit;
};

export const registerStep1Schema = z
  .object({
    username: z
      .string()
      .min(3, '아이디는 3자 이상이어야 합니다.')
      .max(50, '아이디는 50자 이하여야 합니다.')
      .regex(/^[a-zA-Z0-9_]+$/, '아이디는 영문, 숫자, _만 사용 가능합니다.'),
    password: passwordSchema,
    passwordConfirm: z.string(),
    name: z
      .string()
      .min(2, '이름은 2자 이상이어야 합니다.')
      .max(20, '이름은 20자 이하여야 합니다.'),
    gender: z.enum(['남', '여'], { message: '성별을 선택해주세요.' }),
    birth_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, '생년월일 8자리를 입력해주세요.')
      .refine((value) => isOldEnough(value), '만 14세 미만은 가입할 수 없습니다.'),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: '비밀번호가 일치하지 않습니다.',
    path: ['passwordConfirm'],
  });

export type RegisterStep1Type = z.infer<typeof registerStep1Schema>;

export const registerStep2Schema = z.object({
  phone: z
    .string()
    .min(10, '연락처를 입력해주세요.')
    .regex(/^[0-9-]+$/, '숫자와 하이픈(-)만 입력 가능합니다.'),
  email: z.string().email('올바른 이메일 형식이 아닙니다.'),
  hire_date: z.string().optional(),
  unavailable_days: z.array(z.number()).optional(),
});

export type RegisterStep2Type = z.infer<typeof registerStep2Schema>;

// 전체 회원가입 폼 타입
export type RegisterFormData = RegisterStep1Type & RegisterStep2Type;
