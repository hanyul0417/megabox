import type { UserRole } from './role';

export type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface User {
  id: number;
  username: string;
  name: string;
  position: UserRole;
  is_active: boolean;
  is_system: boolean;
  is_admin: boolean;
  status: UserStatus;
  /** 현재 약관에 아직 동의하지 않았는지 */
  needs_consent?: boolean;
  /** 주민등록번호 등 승인 후 입력할 정보가 남았는지 */
  needs_details?: boolean;
}
