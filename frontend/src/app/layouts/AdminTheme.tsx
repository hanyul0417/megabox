import { useLayoutEffect } from 'react';

import type { PropsWithChildren } from 'react';

import { ADMIN_BRAND } from '@/widgets/admin-shell';

/**
 * 하위 화면이 떠 있는 동안 관리자 테마(app/global/admin-theme.css)를 켠다.
 * 크루 화면으로 돌아가면 테마와 브라우저 상단 색을 원래대로 되돌린다.
 */
const AdminTheme = ({ children }: PropsWithChildren) => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const crewTitle = document.title;
    const crewThemeColor = meta?.content;

    root.dataset.app = 'admin';
    if (meta) meta.content = ADMIN_BRAND.themeColor;

    return () => {
      delete root.dataset.app;
      document.title = crewTitle;
      if (meta && crewThemeColor) meta.content = crewThemeColor;
    };
  }, []);

  return children;
};

export default AdminTheme;
