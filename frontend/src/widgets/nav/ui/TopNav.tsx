import { ArrowLeftRight, ChevronDown, LogOut, User } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import { NAV_ITEMS, type NavItemConfig } from '../model/nav.config';

import LogoutDialog from './LogoutDialog';

import { useUserQuery } from '@/entities/user/api/queries';
import { hasAdminAccess } from '@/entities/user/model/role';
import { useChatUnreadQuery } from '@/features/chat';
import { useMyProfileQuery } from '@/features/mypage';
import { NotificationBell } from '@/features/notification';
import logo from '@/shared/assets/logo/Megabox_Logo_Indigo.png';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { ROUTES } from '@/shared/constants/routes';
import { getAvatarSrc } from '@/shared/lib/avatar';
import { cn } from '@/shared/lib/utils';

// ── 메인 ─────────────────────────────────────────────────────────────────────

const TopNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: user } = useUserQuery();
  const { data: profile } = useMyProfileQuery();
  const { data: chatUnread } = useChatUnreadQuery();
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const isAdmin = !!user && hasAdminAccess(user.position);

  const avatarImageUrl = getAvatarSrc(profile?.profile_image, profile?.gender);

  const avatarFallback = user?.name ? user.name.charAt(0) : '?';

  const isActive = (item: NavItemConfig) => {
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!item.requiredRoles) return true;
    if (!user) return false;
    return item.requiredRoles.includes(user.position);
  });

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 hidden h-[72px] border-b border-gray-200 bg-white/90 backdrop-blur-md lg:block">
        <div className="mx-auto flex h-full max-w-7xl items-center px-8">
          {/* 로고 */}
          <Link to={ROUTES.ROOT} className="mr-10 flex shrink-0 items-center">
            <img src={logo} alt="MEGABOX" className="h-6" />
          </Link>

          {/* 메인 Nav */}
          <nav aria-label="주요 메뉴" className="flex h-full items-stretch gap-1">
            {visibleItems.map((item) => {
              const active = isActive(item);
              const unreadBadge = item.key === 'chat' ? (chatUnread?.count ?? 0) : undefined;

              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => void navigate(item.path)}
                  className={cn(
                    'relative flex items-center gap-1.5 px-3 text-[15px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset',
                    active
                      ? 'font-bold text-mega'
                      : 'font-medium text-gray-600 hover:text-gray-900',
                  )}
                >
                  <span>{item.label}</span>

                  {unreadBadge != null && unreadBadge > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold leading-4 text-center">
                      {unreadBadge > 9 ? '9+' : unreadBadge}
                    </span>
                  )}

                  {active && (
                    <span className="absolute inset-x-3 -bottom-px h-[3px] rounded-t-full bg-mega" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Spacer */}
          <div className="flex-1" />

          {/* 관리자 화면 전환 */}
          {isAdmin && (
            <Link
              to={ROUTES.ADMIN}
              className="mr-1 flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <ArrowLeftRight className="size-4" />
              관리메뉴 이동
            </Link>
          )}

          {/* 우측 영역 */}
          <div className="ml-2 flex items-center gap-2">
            <NotificationBell />

            {/* 유저 드롭다운 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2.5 rounded-full py-1.5 pr-3 pl-1.5 transition-colors duration-150 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-ring/40 data-[state=open]:bg-gray-100">
                  <Avatar className="size-9 shrink-0">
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
                  <div className="flex flex-col items-start leading-none">
                    <span className="max-w-[88px] truncate text-sm font-semibold text-gray-900">
                      {user?.name ?? '-'}
                    </span>
                    <span className="mt-1 text-xs text-gray-500">{user?.position ?? ''}</span>
                  </div>
                  <ChevronDown className="size-4 text-gray-400" />
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="end"
                sideOffset={10}
                className="w-52 border-gray-100 p-1.5"
              >
                <div className="px-3 py-2.5 mb-1">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-8 shrink-0">
                      {avatarImageUrl && (
                        <AvatarImage
                          src={avatarImageUrl}
                          alt={user?.name}
                          className="object-cover bg-mega-soft"
                        />
                      )}
                      <AvatarFallback className="bg-mega-light text-mega text-xs font-bold">
                        {avatarFallback}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {user?.name ?? '-'}
                      </p>
                      <p className="text-xs text-gray-400">{user?.position ?? ''}</p>
                    </div>
                  </div>
                </div>

                <DropdownMenuSeparator className="my-1" />

                <DropdownMenuItem
                  className="gap-2 rounded-lg cursor-pointer px-3 py-2"
                  onClick={() => void navigate(ROUTES.MYPAGE)}
                >
                  <User className="size-4 text-gray-400" />
                  <span className="text-sm">마이페이지</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="my-1" />

                <DropdownMenuItem
                  className="gap-2 rounded-lg cursor-pointer px-3 py-2 text-red-500 focus:text-red-500 focus:bg-red-50"
                  onClick={() => setLogoutDialogOpen(true)}
                >
                  <LogOut className="size-4" />
                  <span className="text-sm">로그아웃</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <LogoutDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen} />
    </>
  );
};

export default TopNav;
