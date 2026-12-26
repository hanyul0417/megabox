import { AlertTriangle, ArrowLeftRight, LogOut, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Link } from 'react-router';

import { NAV_ITEMS, type NavItemConfig } from '../model/nav.config';

import NavItem from './NavItem';

import { useUserQuery } from '@/entities/user/api/queries';
import { hasAdminAccess } from '@/entities/user/model/role';
import { useChatUnreadQuery } from '@/features/chat';
import { useLogoutMutation } from '@/features/login/api/queries';
import { useMyProfileQuery } from '@/features/mypage';
import { NotificationBell } from '@/features/notification';
import logo from '@/shared/assets/logo/Logo_white.png';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/components/ui/avatar';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@/shared/components/ui/dialog';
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
  const { mutate: logout } = useLogoutMutation();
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

  const handleLogout = () => {
    logout();
    setLogoutDialogOpen(false);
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
          className="flex size-10 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Divider */}
      <div className="mx-3 h-px bg-white/10" />

      {/* Nav items */}
      <nav className="flex-1 px-3 py-4 flex flex-col gap-1 overflow-y-auto scrollbar-hide">
        {visibleItems.map((item) => (
          <NavItem
            key={item.key}
            icon={item.icon}
            label={item.label}
            active={isActive(item)}
            onClick={() => handleNavClick(item.path)}
            badge={
              item.key === 'chat' ? (chatUnread?.count ?? 0) : undefined
            }
          />
        ))}
      </nav>

      {/* 관리자 화면 전환 */}
      {isAdmin && (
        <div className="shrink-0 border-t border-white/10 px-3 py-2">
          <NavItem
            icon={ArrowLeftRight}
            label="관리메뉴 이동"
            onClick={() => handleNavClick(ROUTES.ADMIN)}
          />
        </div>
      )}

      {/* User section */}
      <div className="mx-3 h-px bg-white/10" />
      <div className="p-3 shrink-0">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/8 transition-colors">
          <Avatar className="size-8 shrink-0">
            {avatarImageUrl && (
              <AvatarImage src={avatarImageUrl} alt={user?.name} className="object-cover bg-mega-soft" />
            )}
            <AvatarFallback className="bg-white/20 text-white text-sm font-semibold">
              {avatarFallback}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.name ?? '-'}</p>
            <p className="text-xs text-white/50 truncate">{user?.position ?? ''}</p>
          </div>
          <div className="flex gap-0.5">
            <NotificationBell dark />
            <Button
              variant="ghost"
              size="icon"
              className="size-10 rounded-xl text-white/55 hover:text-white hover:bg-white/10"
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
              className="size-10 rounded-xl text-white/55 hover:text-white hover:bg-white/10"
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
      {/* Desktop sidebar - hidden (TopNav로 대체) */}
      <aside className="hidden fixed inset-y-0 left-0 w-[240px] bg-nav-bg flex-col z-40 border-r border-white/5">
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      <div
        aria-hidden
        className={cn(
          'fixed inset-0 z-40 bg-gray-950/45 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden',
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
      />

      {/* Mobile drawer — 닫힘 상태에선 invisible 로 그림자/포커스가 새지 않게 */}
      <aside
        aria-label="전체 메뉴"
        aria-hidden={!isOpen}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col bg-nav-bg lg:hidden',
          'pt-safe pb-safe transition-[transform,visibility] duration-300 ease-out',
          isOpen ? 'visible translate-x-0 shadow-2xl' : 'invisible -translate-x-full',
        )}
      >
        {sidebarContent}
      </aside>

      {/* Logout dialog */}
      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent showCloseButton={false} className="p-0 overflow-hidden max-w-sm rounded-2xl">
          <div className="bg-red-500 px-6 py-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <LogOut className="text-white size-5" />
            </div>
            <DialogTitle className="text-white font-bold">로그아웃</DialogTitle>
            <DialogClose className="ml-auto text-white/70 hover:text-white transition-colors rounded-lg hover:bg-white/10 p-1">
              <X className="size-5" />
            </DialogClose>
          </div>

          <div className="p-6 space-y-4">
            <div className="bg-red-50 border border-red-100 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="size-5 text-red-400 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-sm mb-1 text-red-600">로그아웃 하시겠습니까?</p>
                  <p className="text-xs leading-relaxed text-red-400">
                    현재 세션이 종료되며 로그인 페이지로 이동합니다.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setLogoutDialogOpen(false)}
              className="flex-1 rounded-xl h-10"
            >
              취소
            </Button>
            <Button
              onClick={handleLogout}
              className="flex-1 bg-red-500 hover:bg-red-600 text-white rounded-xl h-10 shadow-sm"
            >
              로그아웃
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SideNav;
