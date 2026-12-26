import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';

import AdminLoading from './AdminLoading';

import { useChatRealtime } from '@/features/chat';
import { NotificationBell, usePushSubscriptionSync } from '@/features/notification';
import { useAuthStore } from '@/shared/model/authStore';
import { AdminMobileBar, AdminSidebar } from '@/widgets/admin-shell';

/** 관리자 화면 레이아웃 — 데스크탑은 고정 사이드바, 모바일은 상단 바 + 서랍 */
const AdminLayout = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { pathname } = useLocation();
  usePushSubscriptionSync(isAuthenticated);
  useChatRealtime(isAuthenticated);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-app-bg">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border lg:block">
        <AdminSidebar action={<NotificationBell />} />
      </aside>

      <div className="flex min-h-dvh flex-col lg:pl-60">
        <AdminMobileBar />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:px-6 lg:px-10 lg:py-9">
          <Suspense fallback={<AdminLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
