export type LostFoundTab = 'found' | 'report';

export const TABS = [
  { key: 'found', label: '습득물' },
  { key: 'report', label: '분실 접수' },
] as const;

export const TEXTS = {
  found: {
    add: '습득물 등록',
    search: '접수번호, 물건, 장소 검색',
    open: '보관 중',
    done: '찾아감',
    empty: '보관 중인 습득물이 없습니다.',
    emptyDone: '찾아간 물건이 없습니다.',
  },
  report: {
    add: '분실 접수하기',
    search: '물건, 고객명, 연락처 검색',
    open: '찾는 중',
    done: '처리 완료',
    empty: '접수된 분실물이 없습니다.',
    emptyDone: '처리가 끝난 접수가 없습니다.',
  },
} as const;
