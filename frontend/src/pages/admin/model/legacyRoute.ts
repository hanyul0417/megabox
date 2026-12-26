import { ADMIN_ROUTES } from '@/shared/constants/routes';

const LEGACY_TABS: Record<string, string> = {
  pending: ADMIN_ROUTES.SIGNUPS,
  'leave-shift': ADMIN_ROUTES.REQUESTS,
  users: ADMIN_ROUTES.USERS,
  attendance: ADMIN_ROUTES.ATTENDANCE,
  'payroll-history': ADMIN_ROUTES.PAYROLL,
  uniform: ADMIN_ROUTES.UNIFORMS,
  'fixed-dayoff': ADMIN_ROUTES.FIXED_DAYOFFS,
  holiday: ADMIN_ROUTES.HOLIDAYS,
  insurance: ADMIN_ROUTES.INSURANCE,
  'default-wage': ADMIN_ROUTES.MINIMUM_WAGE,
  'pay-date': ADMIN_ROUTES.PAY_DATES,
  'shift-presets': ADMIN_ROUTES.SHIFT_PRESETS,
  'dayoff-limit': ADMIN_ROUTES.WORK_RULES,
  'kiosk-notice': ADMIN_ROUTES.KIOSK_NOTICES,
  'kiosk-checklist': ADMIN_ROUTES.KIOSK_CHECKLIST,
  broadcast: ADMIN_ROUTES.BROADCAST,
};

const LEGACY_CATEGORIES: Record<string, string> = {
  approval: ADMIN_ROUTES.SIGNUPS,
  staff: ADMIN_ROUTES.USERS,
  settings: ADMIN_ROUTES.HOLIDAYS,
};

/** 예전 탭 주소(/admin?category=staff&tab=users)에 해당하는 새 경로. 없으면 null */
export const resolveLegacyAdminPath = (params: URLSearchParams): string | null =>
  LEGACY_TABS[params.get('tab') ?? ''] ?? LEGACY_CATEGORIES[params.get('category') ?? ''] ?? null;
