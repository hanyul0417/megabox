/** 지점 이름 (안산중앙, 진천). 배포 환경마다 다르다 */
export const STORE_NAME = (import.meta.env.VITE_STORE_NAME as string | undefined) ?? '';
