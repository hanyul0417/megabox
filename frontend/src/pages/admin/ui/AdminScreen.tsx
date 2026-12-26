import { useEffect } from 'react';

import type { AdminMenuItem } from '@/widgets/admin-shell';
import type { PropsWithChildren } from 'react';

import { ADMIN_BRAND } from '@/widgets/admin-shell';

interface AdminScreenProps extends PropsWithChildren {
  item: AdminMenuItem;
}

/** 모든 관리자 화면의 공통 틀 — 제목·설명은 메뉴 설정에서 가져온다 */
const AdminScreen = ({ item, children }: AdminScreenProps) => {
  useEffect(() => {
    document.title = `${item.label} · ${ADMIN_BRAND.name}`;
  }, [item.label]);

  return (
    <div className="flex flex-col gap-5 lg:gap-7">
      <header>
        <h1 className="text-[22px] leading-tight font-bold text-gray-900 lg:text-[28px]">
          {item.label}
        </h1>
        <p className="mt-1.5 text-sm text-gray-500">{item.description}</p>
      </header>

      {item.surface === 'plain' ? (
        children
      ) : (
        <section className="min-h-[400px] min-w-0 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
          {children}
        </section>
      )}
    </div>
  );
};

export default AdminScreen;
