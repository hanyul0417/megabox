import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { Navigate, useSearchParams, type RouteObject } from 'react-router';

import AdminLayout from '../layouts/AdminLayout';
import AdminLoading from '../layouts/AdminLoading';
import AdminTheme from '../layouts/AdminTheme';

import { AuthRoute } from './AuthRoute';

import { AdminScreen, resolveLegacyAdminPath } from '@/pages/admin';
import { ADMIN_ROUTES } from '@/shared/constants/routes';
import { ADMIN_MENU_ITEMS, type AdminMenuKey } from '@/widgets/admin-shell';

/**
 * 메뉴 키 → 화면 컴포넌트.
 * 화면별로 지연 로딩하므로 관리자 기능이 늘어도 크루 화면의 번들은 커지지 않는다.
 */
const ADMIN_SCREENS: Record<AdminMenuKey, LazyExoticComponent<ComponentType>> = {
  dashboard: lazy(() => import('@/pages/admin/ui/DashboardPage')),

  handover: lazy(() => import('@/features/handover/ui/HandoverBoard')),
  'shared-files': lazy(() => import('@/features/shared-files/ui/SharedFileManagement')),
  printouts: lazy(() => import('@/features/printout/ui/PrintAll')),
  films: lazy(() => import('@/features/film/ui/FilmManagement')),
  'lost-found': lazy(() => import('@/features/lost-found/ui/LostFoundManagement')),

  'branch-requests': lazy(() => import('@/features/branch/ui/RequestManagement')),
  'branch-chat': lazy(() => import('@/features/branch/ui/BranchChat')),

  'concession-stock': lazy(() => import('@/features/concession/ui/StockManagement')),
  'concession-orders': lazy(() => import('@/features/concession/ui/OrderManagement')),
  'concession-receipts': lazy(() => import('@/features/concession/ui/ReceiptManagement')),
  'concession-sales': lazy(() => import('@/features/concession/ui/SalesManagement')),
  'concession-products': lazy(() => import('@/features/concession/ui/ProductManagement')),

  distributors: lazy(() => import('@/features/accounting/ui/DistributorManagement')),

  signups: lazy(() =>
    import('@/features/admin/ui/PendingUsersTab').then((m) => ({ default: m.PendingUsersTab })),
  ),
  requests: lazy(() =>
    import('@/features/admin/ui/LeaveShiftApprovalTab').then((m) => ({
      default: m.LeaveShiftApprovalTab,
    })),
  ),

  users: lazy(() => import('@/features/admin/ui/UserManagement')),
  contracts: lazy(() => import('@/features/contract/ui/ContractManagement')),
  resignations: lazy(() => import('@/features/contract/ui/ResignationManagement')),
  attendance: lazy(() => import('@/features/attendance/ui/AttendanceManagement')),
  'attendance-issues': lazy(() => import('@/features/attendance-issue/ui/AttendanceIssues')),
  payroll: lazy(() => import('@/features/admin/ui/UserPayrollHistoryTab')),
  uniforms: lazy(() => import('@/features/admin/ui/UniformManagement')),
  'fixed-dayoffs': lazy(() => import('@/features/admin/ui/FixedDayoffManagement')),

  holidays: lazy(() => import('@/features/admin/ui/HolidayManagement')),
  insurance: lazy(() => import('@/features/admin/ui/InsuranceRateManagement')),
  'minimum-wage': lazy(() => import('@/features/admin/ui/DefaultWageManagement')),
  'pay-dates': lazy(() => import('@/features/admin/ui/PayDateManagement')),

  'shift-presets': lazy(() => import('@/features/admin/ui/ShiftPresetManagement')),
  'work-rules': lazy(() => import('@/features/admin/ui/DayoffLimitManagement')),
  broadcast: lazy(() => import('@/features/admin/ui/AdminBroadcast')),
  'audit-logs': lazy(() => import('@/features/audit-log/ui/AuditLogList')),
};

/** 예전 탭 주소(/admin?category=…&tab=…)로 들어오면 새 주소로 보낸다 */
const LegacyAdminRedirect = ({ children }: { children: React.ReactNode }) => {
  const [searchParams] = useSearchParams();
  const target = resolveLegacyAdminPath(searchParams);
  return target ? <Navigate to={target} replace /> : children;
};

const screenRoutes: RouteObject[] = ADMIN_MENU_ITEMS.map((item) => {
  const Screen = ADMIN_SCREENS[item.key];
  const element = (
    <AdminScreen key={item.key} item={item}>
      <Screen />
    </AdminScreen>
  );

  return item.path === ADMIN_ROUTES.DASHBOARD
    ? { index: true, element: <LegacyAdminRedirect>{element}</LegacyAdminRedirect> }
    : { path: item.path, element };
});

export const adminRoute: RouteObject = {
  path: ADMIN_ROUTES.DASHBOARD,
  element: (
    <AdminTheme>
      <AuthRoute requireAdmin fallback={<AdminLoading />}>
        <AdminLayout />
      </AuthRoute>
    </AdminTheme>
  ),
  children: [
    ...screenRoutes,
    // 출력물을 한 화면으로 합치기 전의 주소
    {
      path: `${ADMIN_ROUTES.PRINTOUTS}/*`,
      element: <Navigate to={ADMIN_ROUTES.PRINTOUTS} replace />,
    },
    { path: '*', element: <Navigate to={ADMIN_ROUTES.DASHBOARD} replace /> },
  ],
};
