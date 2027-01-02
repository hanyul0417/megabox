const STORE = (import.meta.env.VITE_STORE_NAME as string | undefined) ?? '';

/** 상대 지점. 지점 소통 메뉴의 이름으로 쓴다 (안산중앙에서는 '진천', 진천에서는 '안산') */
export const PEER_BRANCH = STORE === '진천' ? '안산' : '진천';

/** 관리자 화면 이름 — 사이드바, 모바일 헤더, 브라우저 탭 제목에 쓰인다 */
export const ADMIN_BRAND = {
  name: '관리자',
  store: STORE,
  themeColor: '#f2f6fa',
} as const;
