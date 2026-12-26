import { ChevronRight, Folder, FolderOpen } from 'lucide-react';
import { useEffect, useId } from 'react';
import { NavLink, useLocation } from 'react-router';

import {
  ADMIN_DASHBOARD,
  ADMIN_MENU,
  type AdminBadgeKey,
  type AdminMenuFolder,
  type AdminMenuItem,
} from '../model/menu.config';
import { useMenuTreeStore } from '../model/menuTreeStore';

import CountBadge from './CountBadge';
import { focusRing } from './styles';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/utils';

const rowClass = cn(
  'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors lg:min-h-9',
  focusRing,
);

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    rowClass,
    isActive
      ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground'
      : 'font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  );

const folderKey = (sectionKey: string, folder: AdminMenuFolder) => `${sectionKey}/${folder.key}`;

/** 현재 화면이 들어 있는 업무와 폴더의 키 */
const findParentKeys = (pathname: string): string[] => {
  for (const section of ADMIN_MENU) {
    for (const folder of section.folders) {
      if (folder.items.some((item) => item.path === pathname)) {
        return [section.key, folderKey(section.key, folder)];
      }
    }
  }
  return [];
};

interface BranchProps {
  label: string;
  icon: LucideIcon;
  open: boolean;
  onToggle: () => void;
  /** 접혀 있을 때만 표시되는 하위 메뉴의 대기 건수 합계 */
  count: number;
  strong?: boolean;
  children: ReactNode;
}

const Branch = ({ label, icon: Icon, open, onToggle, count, strong, children }: BranchProps) => {
  const panelId = useId();

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={cn(
          rowClass,
          'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          strong ? 'font-semibold text-sidebar-accent-foreground' : 'font-medium',
        )}
      >
        <Icon className="size-4 shrink-0 opacity-80" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {!open && <CountBadge count={count} label="대기" />}
        <ChevronRight
          className={cn('size-3.5 shrink-0 opacity-50 transition-transform', open && 'rotate-90')}
        />
      </button>
      <div id={panelId} hidden={!open} className="mt-0.5 ml-5 border-l border-sidebar-border pl-2">
        {children}
      </div>
    </li>
  );
};

interface AdminMenuTreeProps {
  badges: Record<AdminBadgeKey, number>;
  onNavigate?: () => void;
}

/** 대시보드 + 업무 > 폴더 > 화면 트리 */
const AdminMenuTree = ({ badges, onNavigate }: AdminMenuTreeProps) => {
  const { pathname } = useLocation();
  const { openKeys, toggle, reveal } = useMenuTreeStore();

  // 알림이나 주소로 바로 들어와도 현재 화면이 보이도록 상위 폴더를 펼친다
  useEffect(() => {
    reveal(findParentKeys(pathname));
  }, [pathname, reveal]);

  const countOf = (items: readonly AdminMenuItem[]) =>
    items.reduce((sum, item) => sum + (item.badge ? badges[item.badge] : 0), 0);

  const DashboardIcon = ADMIN_DASHBOARD.icon;

  return (
    <ul className="flex flex-col gap-1">
      <li className="mb-2">
        <NavLink to={ADMIN_DASHBOARD.path} end onClick={onNavigate} className={linkClass}>
          <DashboardIcon className="size-4 shrink-0 opacity-80" />
          {ADMIN_DASHBOARD.label}
        </NavLink>
      </li>

      {ADMIN_MENU.map((section) => (
        <Branch
          key={section.key}
          strong
          label={section.label}
          icon={section.icon}
          open={openKeys.includes(section.key)}
          onToggle={() => toggle(section.key)}
          count={countOf(section.folders.flatMap((folder) => folder.items))}
        >
          {section.folders.length === 0 ? (
            <p className="px-3 py-2 text-[13px] text-gray-500">아직 메뉴가 없습니다</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {section.folders.map((folder) => {
                const key = folderKey(section.key, folder);
                const open = openKeys.includes(key);
                return (
                  <Branch
                    key={key}
                    label={folder.label}
                    icon={open ? FolderOpen : Folder}
                    open={open}
                    onToggle={() => toggle(key)}
                    count={countOf(folder.items)}
                  >
                    <ul className="flex flex-col gap-0.5">
                      {folder.items.map((item) => (
                        <li key={item.key}>
                          <NavLink to={item.path} onClick={onNavigate} className={linkClass}>
                            <span className="truncate">{item.label}</span>
                            {item.badge && <CountBadge count={badges[item.badge]} label="대기" />}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </Branch>
                );
              })}
            </ul>
          )}
        </Branch>
      ))}
    </ul>
  );
};

export default AdminMenuTree;
