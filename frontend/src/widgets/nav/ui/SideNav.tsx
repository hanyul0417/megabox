import { ArrowLeftRight, LogOut, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Link } from 'react-router';

import { NAV_ITEMS, type NavItemConfig } from '../model/nav.config';

import LogoutDialog from './LogoutDialog';
import NavItem from './NavItem';

import { useUserQuery } from '@/entities/user/api/queries';
import { hasAdminAccess } from '@/entities/user/model/role';
import { useChatUnreadQuery } from '@/features/chat';
import { useMyProfileQuery } from '@/features/mypage';
import { NotificationBell } from '@/features/notification';
import logo from '@/shared/assets/logo/Megabox_Logo_Indigo.png';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/components/ui/avatar';
import { Button } from '@/shared/components/ui/button';
import { ROUTES } from '@/shared/constants/routes';
import { getAvatarSrc } from '@/shared/lib/avatar';
import { cn } from '@/shared/lib/utils';

interface SideNavProps {
  isOpen?: boolean;
  onClose?: () => void;
}

// ── 메인 ─────────────────────────────────────────────────────────────────────

const SideNav = ({ isOpen = false, onClose }: SideNavProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: user } = useUserQuery();
  const { data: profile } = useMyProfileQuery();
  const { data: chatUnread } = useChatUnreadQuery();
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const isAdmin = !!user && hasAdminAccess(user.position);

  // 드로어가 열린 동안: Esc 로 닫기 + 배경 스크롤 잠금
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const avatarImageUrl = getAvatarSrc(profile?.profile_image, profile?.gender);

  const isActive = (item: NavItemConfig) => {
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!item.requiredRoles) return true;
    if (!user) return false;
    return item.requiredRoles.includes(user.position);
  });

  const handleNavClick = (path: string) => {
    void navigate(path);
    onClose?.();
  };

  const avatarFallback = user?.name ? user.name.charAt(0) : '?';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center justify-between h-16 pl-5 pr-3 shrink-0">
        <Link to={ROUTES.ROOT} onClick={onClose} className="flex items-center gap-2">
          <img src={logo} alt="MegaHub" className="h-6" />
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="메뉴 닫기"
          className="flex size-10 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 py-4 flex flex-col gap-1 overflow-y-auto scrollbar-hide">
        {visibleItems.map((item) => (
          <NavItem
            key={item.key}
            icon={item.icon}
            label={item.label}
            active={isActive(item)}
            onClick={() => handleNavClick(item.path)}
            badge={item.key === 'chat' ? (chatUnread?.count ?? 0) : undefined}
          />
        ))}
      </nav>

      {/* 관리자 화면 전환 */}
      {isAdmin && (
        <div className="shrink-0 border-t border-gray-100 px-3 py-2">
          <NavItem
            icon={ArrowLeftRight}
            label="관리메뉴 이동"
            onClick={() => handleNavClick(ROUTES.ADMIN)}
          />
        </div>
      )}

      {/* User section */}
      <div className="h-px bg-gray-100" />
      <div className="p-3 shrink-0">
        <div className="flex items-center gap-3 px-2 py-2">
          <Avatar className="size-8 shrink-0">
            {avatarImageUrl && (
              <AvatarImage
                src={avatarImageUrl}
                alt={user?.name}
                className="object-cover bg-mega-soft"
              />
            )}
            <AvatarFallback className="bg-mega-light text-sm font-bold text-mega">
              {avatarFallback}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900">{user?.name ?? '-'}</p>
            <p className="truncate text-xs text-gray-500">{user?.position ?? ''}</p>
          </div>
          <div className="flex gap-0.5">
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon"
              className="size-9"
              onClick={() => {
                void navigate(ROUTES.MYPAGE);
                onClose?.();
              }}
              title="마이페이지"
              aria-label="마이페이지"
            >
              <User className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-9"
              onClick={() => setLogoutDialogOpen(true)}
              title="로그아웃"
              aria-label="로그아웃"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      <div
        aria-hidden
        className={cn(
          'fixed inset-0 z-40 bg-navy-950/40 backdrop-blur-sm transition-opacity duration-300 lg:hidden',
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
      />

      {/* Mobile drawer — 닫힘 상태에선 invisible 로 그림자/포커스가 새지 않게 */}
      <aside
        aria-label="전체 메뉴"
        aria-hidden={!isOpen}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col rounded-r-3xl bg-white lg:hidden',
          'pt-safe pb-safe transition-[transform,visibility] duration-300 ease-out',
          isOpen ? 'visible translate-x-0 shadow-2xl' : 'invisible -translate-x-full',
        )}
      >
        {sidebarContent}
      </aside>

      <LogoutDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen} />
    </>
  );
};

export default SideNav;
