import type { ConsentDTO } from '@/entities/terms/api/dto';
import type { User } from '@/entities/user/model/user';

// ── 로그인 ───────────────────────────────────────────────
export interface LoginRequestDTO {
  username: string;
  password: string;
  /** 자동 로그인. 끄면 브라우저를 닫을 때 로그아웃된다 */
  remember: boolean;
}

export interface LoginResponseDTO {
  access_token: string;
  token_type: string;
  expires_in: number; // 초 단위 (예: 900)
  user: User;
}

// ── 로그아웃 ─────────────────────────────────────────────
export interface LogOutResponseDTO {
  message: string;
}

// ── 아이디 중복 확인 ──────────────────────────────────────
export interface UsernameCheckResponseDTO {
  available: boolean;
  message: string;
}

// ── 회원가입 ─────────────────────────────────────────────
export interface RegisterRequestDTO {
  consent: ConsentDTO;

  // 기본 정보
  username: string;
  password: string;
  name: string;
  gender: '남' | '여'; // GenderEnum 값
  birth_date: string; // "YYYY-MM-DD"

  // 연락처·근무 정보
  phone: string;
  email: string;
  hire_date?: string;
  unavailable_days?: number[]; // 0=일 ~ 6=토
}

export interface RegisterResponseDTO {
  message: string;
}

// ── Token Refresh 응답 ────────────────────────────────────
export interface RefreshResponseDTO {
  access_token: string;
  token_type: string;
  expires_in: number;
}
