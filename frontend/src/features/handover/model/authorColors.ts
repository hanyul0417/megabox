import type { HandoverAdminDTO } from '../api/dto';

import { getContrast, getReadableText } from '@/shared/lib/color';

/** 작성자 색을 칠하는 스타일 — 아바타, 점, 달력 항목에 공통으로 쓴다 */
export interface AuthorColor {
  backgroundColor: string;
  /** 배경 위에서 읽히는 글자색 */
  color: string;
  border: string;
}

/** 직접 고르기 전의 기본 색이자 빠른 선택 색 */
export const PRESET_COLORS = [
  '#315f91',
  '#c2607a',
  '#2f8f83',
  '#c08428',
  '#7b62b3',
  '#5c8f3c',
  '#c96a3d',
  '#3d9cc4',
  '#a3559a',
  '#8a7050',
] as const;

/** 지금은 관리자가 아닌 작성자 */
const FORMER_COLOR = '#8794a5';

export const toAuthorColor = (hex: string): AuthorColor => ({
  backgroundColor: hex,
  color: getReadableText(hex),
  // 흰 바탕에 묻히는 밝은 색은 회색 테두리로 구분한다
  border: `1px solid ${getContrast(hex, '#ffffff') < 3 ? '#8794a5' : hex}`,
});

/** 관리자가 고른 색. 아직 고르지 않았으면 관리자 순서대로 기본 색 */
export const getAdminHex = (admins: HandoverAdminDTO[], id: number): string => {
  const index = admins.findIndex((admin) => admin.id === id);
  if (index < 0) return FORMER_COLOR;
  return admins[index].color ?? PRESET_COLORS[index % PRESET_COLORS.length];
};

export type GetAuthorColor = (authorId: number | null) => AuthorColor;

export const createAuthorColors = (admins: HandoverAdminDTO[]): GetAuthorColor => {
  const colors = new Map(
    admins.map(({ id }) => [id, toAuthorColor(getAdminHex(admins, id))] as const),
  );
  const former = toAuthorColor(FORMER_COLOR);
  return (authorId) => (authorId === null ? undefined : colors.get(authorId)) ?? former;
};
