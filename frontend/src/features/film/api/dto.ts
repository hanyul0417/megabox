export type ScreenFormat = '' | 'scope' | 'flat';

export interface SaveFilmRequestDTO {
  /** YYYY-MM-DD. 미정이면 null */
  release_date: string | null;
  title: string;
  file_title: string;
  /** 상영종류 (2D 자막) */
  kind: string;
  rating: string;
  running_seconds: number | null;
  /** 엔딩크레딧이 시작되는 시간 */
  ending_seconds: number | null;
  /** 어셔 스케줄과 같은 값. 영화명이 같으면 함께 바뀐다 */
  minus_minutes: number | null;
  /** 전송된 상영관 번호 */
  halls: number[];
  sound: string;
  screen_format: ScreenFormat;
  /** null: 미확인, 0: 없음 */
  cookie_count: number | null;
  has_kdm: boolean;
  /** YYYY-MM-DDTHH:mm(:ss) 한국 시간 */
  kdm_start: string | null;
  kdm_end: string | null;
  memo: string;
}

export interface FilmDTO extends SaveFilmRequestDTO {
  id: number;
}

export interface FilmListDTO {
  /** 지점의 상영관 수 */
  hall_count: number;
  films: FilmDTO[];
}
