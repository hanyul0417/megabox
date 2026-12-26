/** 관리자 화면 이름 — 사이드바, 모바일 헤더, 브라우저 탭 제목에 쓰인다 */
export const ADMIN_BRAND = {
  name: '관리자',
  store: (import.meta.env.VITE_STORE_NAME as string | undefined) ?? '',
  themeColor: '#f2f6fa',
} as const;
