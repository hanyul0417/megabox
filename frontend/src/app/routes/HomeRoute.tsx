import { LayoutDashboard } from 'lucide-react';
import { lazy, Suspense } from 'react';

import AdminLoading from '../layouts/AdminLoading';

import { useUserQuery } from '@/entities/user/api/queries';
import { hasAdminAccess } from '@/entities/user/model/role';
import { HomePage } from '@/pages/home';
import { PageHeader } from '@/shared/components/ui/PageHeader';

// 크루가 받는 번들에는 넣지 않는다
const AdminDashboardPage = lazy(() => import('@/pages/admin-dashboard/ui/AdminDashboardPage'));

/** 홈 화면. 관리자에게는 급여 현황·승인 대기 대시보드를 보여준다 */
const HomeRoute = () => {
  const { data: user } = useUserQuery();
  if (!user || !hasAdminAccess(user.position)) return <HomePage />;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        icon={<LayoutDashboard className="size-5 text-mega" />}
        title="대시보드"
        description="이번 달 급여 현황과 승인 대기 항목을 확인합니다."
      />
      <Suspense fallback={<AdminLoading />}>
        <AdminDashboardPage />
      </Suspense>
    </div>
  );
};

export default HomeRoute;
