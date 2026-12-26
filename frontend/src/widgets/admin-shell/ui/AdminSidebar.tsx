import { ArrowLeftRight, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router';

import { ADMIN_MENU, type AdminMenuItem } from '../model/menu.config';
import { useAdminBadges } from '../model/useAdminBadges';

import AdminBrand from './AdminBrand';

import type { ReactNode } from 'react';

import { useUserQuery } from '@/entities/user/api/queries';
import { useChatUnreadQuery } from '@/features/chat';
import { useLogoutMutation } from '@/features/login/api/queries';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { ADMIN_ROUTES, ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/lib/utils';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sidebar-ring';

const CountBadge = ({ count, label }: { count: number; label: string }) =>
  count > 0 ? (
    <span
      aria-label={`${label} ${count}건`}
      className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-ice px-1.5 text-[11px] font-bold text-mega-active tabular-nums"
    >
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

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

  const renderItem = (item: AdminMenuItem) => {
    const Icon = item.icon;
    return (
      <li key={item.key}>
        <NavLink
          to={item.path}
          end={item.path === ADMIN_ROUTES.DASHBOARD}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors lg:min-h-9',
              focusRing,
              isActive
                ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground'
                : 'font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            )
          }
        >
          <Icon className="size-4 shrink-0 opacity-80" />
          <span className="truncate">{item.label}</span>
          {item.badge && <CountBadge count={badges[item.badge]} label="대기" />}
        </NavLink>
      </li>
    );
  };

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 pr-3 pl-5">
        <AdminBrand />
        {action}
      </div>

      <nav aria-label="관리자 메뉴" className="flex-1 overflow-y-auto px-3 pt-1 pb-4">
        {ADMIN_MENU.map((group) => (
          <div key={group.key} className="mt-4 first:mt-0">
            {'label' in group && (
              <p className="mb-1 px-3 text-xs font-semibold text-gray-500">{group.label}</p>
            )}
            <ul className="flex flex-col gap-0.5">
              {(group.items as readonly AdminMenuItem[]).map(renderItem)}
            </ul>
          </div>
        ))}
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
          크루 화면으로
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
