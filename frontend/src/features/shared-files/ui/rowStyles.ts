/** 목록의 열 너비 — 머리글, 폴더, 파일이 같은 값을 써야 줄이 맞는다 (선택 | 이름 | 설명 | 날짜 | 크기 | 버튼) */
export const ROW_GRID =
  'grid grid-cols-[16px_minmax(0,1fr)_36px] items-center gap-x-3 px-4 md:grid-cols-[16px_minmax(0,5fr)_minmax(0,4fr)_104px_72px_36px]';

/** 좁은 화면에서는 이름만 보여주고 나머지는 파일을 눌러 확인한다 */
export const WIDE_CELL = 'hidden truncate md:block';

/** 이름 버튼을 줄 전체로 늘려 어디를 눌러도 열리게 한다 */
export const ROW_BUTTON =
  'flex min-w-0 items-center gap-2.5 text-left text-sm outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset';
