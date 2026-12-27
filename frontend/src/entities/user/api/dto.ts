import type { User } from '../model/user';

export type MeResponseDTO = User;

/** GET /api/auth/users/{id}/card — 프로필 카드 */
export interface UserCardDTO {
  id: number;
  name: string;
  position: string;
  gender?: string | null;
  profile_image?: string | null;
  phone?: string | null; // 비공개 시 타인에게는 null
  share_phone?: boolean;
  birth_date?: string | null; // YYYY-MM-DD (비공개 시 타인에게는 null)
  show_birth_date?: boolean;
}
