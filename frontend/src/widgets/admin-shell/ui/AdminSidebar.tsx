import { ArrowLeftRight, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { useAdminBadges } from '../model/useAdminBadges';

import AdminBrand from './AdminBrand';
import AdminMenuTree from './AdminMenuTree';
import CountBadge from './CountBadge';
import { focusRing } from './styles';

import type { ReactNode } from 'react';

import { useUserQuery } from '@/entities/user/api/queries';
import { useChatUnreadQuery } from '@/features/chat';
import { useLogoutMutation } from '@/features/login/api/queries';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/lib/utils';

interface AdminSidebarProps {
  /** 브랜드 오른쪽 영역 (데스크탑: 알림, 모바일: 닫기 버튼) */
  action?: ReactNode;
  /** 메뉴 이동 시 호출 — 모바일 서랍을 닫는 데 쓴다 */
  onNavigate?: () => void;
}

/** 관리자 메뉴 본체. 데스크탑 사이드바와 모바일 서랍이 함께 쓴다. */
const AdminSidebar = ({ action, onNavigate }: AdminSidebarProps) => {
  const [logoutOpen, setLogoutOpen] = useState(false);
  const badges = useAdminBadges();
  const { data: user } = useUserQuery();
  const { data: chatUnread } = useChatUnreadQuery();
  const { mutate: logout, isPending: isLoggingOut } = useLogoutMutation();

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 pr-3 pl-5">
        <AdminBrand />
        {action}
      </div>

      <nav aria-label="관리자 메뉴" className="flex-1 overflow-y-auto px-3 pt-1 pb-4">
        <AdminMenuTree badges={badges} onNavigate={onNavigate} />
      </nav>

      <div className="shrink-0 border-t border-sidebar-border p-3">
        <Link
          to={ROUTES.ROOT}
          className={cn(
            'flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent lg:min-h-9',
            focusRing,
          )}
        >
          <ArrowLeftRight className="size-4 shrink-0 opacity-80" />
          커뮤니티 이동
          <CountBadge count={chatUnread?.count ?? 0} label="읽지 않은 채팅" />
        </Link>
        <div className="mt-1 flex items-center justify-between gap-2 pl-3">
          <p className="min-w-0 truncate text-sm text-gray-500">{user?.name}</p>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className={cn(
              'flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-gray-500 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:min-h-9',
              focusRing,
            )}
          >
            <LogOut className="size-3.5" />
            로그아웃
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title="로그아웃 하시겠습니까?"
        description="로그인 페이지로 이동합니다."
        confirmLabel="로그아웃"
        isPending={isLoggingOut}
        onConfirm={() => logout()}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  );
};

export default AdminSidebar;
