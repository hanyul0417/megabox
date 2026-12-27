import { useLayoutEffect } from 'react';

import type { PropsWithChildren } from 'react';

/**
 * 하위 화면이 떠 있는 동안 크루 테마(app/global/crew-theme.css)를 끄고
 * App.css 의 기본 네이비 색을 쓴다. (로그인 · 출퇴근)
 */
const ClassicTheme = ({ children }: PropsWithChildren) => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.app = 'classic';
    return () => {
      delete root.dataset.app;
    };
  }, []);

  return children;
};

export default ClassicTheme;
