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
  HANDOVER: '/admin/common/handover',
  SHARED_FILES: '/admin/common/files',
  CONCESSION_STOCK: '/admin/concession/stock',
  CONCESSION_RECEIPTS: '/admin/concession/receipts',
  CONCESSION_SALES: '/admin/concession/sales',
  CONCESSION_PRODUCTS: '/admin/concession/products',
  SIGNUPS: '/admin/cs/approvals/signups',
  REQUESTS: '/admin/cs/approvals/requests',
  USERS: '/admin/cs/staff/users',
  ATTENDANCE: '/admin/cs/staff/attendance',
  PAYROLL: '/admin/cs/staff/payroll',
  UNIFORMS: '/admin/cs/staff/uniforms',
  FIXED_DAYOFFS: '/admin/cs/staff/fixed-dayoffs',
  HOLIDAYS: '/admin/cs/pay-standards/holidays',
  INSURANCE: '/admin/cs/pay-standards/insurance',
  MINIMUM_WAGE: '/admin/cs/pay-standards/minimum-wage',
  PAY_DATES: '/admin/cs/pay-standards/pay-dates',
  SHIFT_PRESETS: '/admin/cs/operations/shift-presets',
  WORK_RULES: '/admin/cs/operations/work-rules',
  KIOSK_NOTICES: '/admin/cs/operations/kiosk-notices',
  KIOSK_CHECKLIST: '/admin/cs/operations/kiosk-checklist',
  BROADCAST: '/admin/cs/operations/broadcast',
} as const;
