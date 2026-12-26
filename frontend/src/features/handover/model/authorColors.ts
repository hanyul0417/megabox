import type { HandoverAdminDTO } from '../api/dto';

export interface AuthorColor {
  /** 아바타·점 */
  solid: string;
  /** 달력 항목 배경 */
  soft: string;
  /** soft 위의 글자 */
  text: string;
}

/** 관리자 화면의 네이비 톤에 맞춰 채도를 낮춘 색. 관리자 순서대로 배정한다 */
const PALETTE: readonly AuthorColor[] = [
  { solid: '#315f91', soft: '#e3ecf5', text: '#24466d' }, // 네이비
  { solid: '#c2607a', soft: '#fae9ee', text: '#8f3a52' }, // 로즈
  { solid: '#2f8f83', soft: '#e0f2ef', text: '#1d655c' }, // 청록
  { solid: '#c08428', soft: '#fbf0dc', text: '#81550f' }, // 앰버
  { solid: '#7b62b3', soft: '#eeeaf7', text: '#574089' }, // 바이올렛
  { solid: '#5c8f3c', soft: '#eaf3e3', text: '#3f6627' }, // 그린
  { solid: '#c96a3d', soft: '#fbebe3', text: '#8d4320' }, // 오렌지
  { solid: '#3d9cc4', soft: '#e1f2f9', text: '#1e6685' }, // 스카이
  { solid: '#a3559a', soft: '#f6e8f4', text: '#75366d' }, // 플럼
  { solid: '#8a7050', soft: '#f2ece4', text: '#624d33' }, // 브라운
];

/** 지금은 관리자가 아닌 작성자 */
const FORMER: AuthorColor = { solid: '#8794a5', soft: '#eff3f7', text: '#536174' };

export type GetAuthorColor = (authorId: number | null) => AuthorColor;

export const createAuthorColors = (admins: HandoverAdminDTO[]): GetAuthorColor => {
  const colors = new Map(admins.map(({ id }, i) => [id, PALETTE[i % PALETTE.length]]));
  return (authorId) => (authorId === null ? undefined : colors.get(authorId)) ?? FORMER;
};
