/** 해당 파일에서 라우팅 경로를 관리합니다 */

export const ROUTES = {
  ROOT: '/',
  AUTH: '/auth',
  PAY: '/pay',
  LOGIN: '/login',
  COMMUNITY: '/community',
  APPLY: '/apply',
  WORK_STATUS: '/work-status',
  ADMIN: '/admin',
  SCHEDULE: '/schedule',
  MYPAGE: '/mypage',
  CHAT: '/chat',
  SHOWTIME: '/showtime',
  NOT_FOUND: '*',
} as const;

/** 관리자 화면(/admin) 경로 */
export const ADMIN_ROUTES = {
  DASHBOARD: '/admin',
  SIGNUPS: '/admin/approvals/signups',
  REQUESTS: '/admin/approvals/requests',
  USERS: '/admin/staff/users',
  ATTENDANCE: '/admin/staff/attendance',
  PAYROLL: '/admin/staff/payroll',
  UNIFORMS: '/admin/staff/uniforms',
  FIXED_DAYOFFS: '/admin/staff/fixed-dayoffs',
  HOLIDAYS: '/admin/pay-standards/holidays',
  INSURANCE: '/admin/pay-standards/insurance',
  MINIMUM_WAGE: '/admin/pay-standards/minimum-wage',
  PAY_DATES: '/admin/pay-standards/pay-dates',
  SHIFT_PRESETS: '/admin/operations/shift-presets',
  WORK_RULES: '/admin/operations/work-rules',
  KIOSK_NOTICES: '/admin/operations/kiosk-notices',
  KIOSK_CHECKLIST: '/admin/operations/kiosk-checklist',
  BROADCAST: '/admin/operations/broadcast',
} as const;
