export type ScreenFormat = '' | 'scope' | 'flat';

/** 빈 값이면 배급사에 정해 둔 방식을 따른다 */
export type FilmSettlement = '' | 'monthly' | 'weekly';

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
  /** 확인용 값. 어셔 스케줄의 마이너스 시간과 연동하지 않는다 */
  minus_minutes: number | null;
  /** 전송된 상영관 번호 */
  halls: number[];
  /** 사운드 크기, 소수점 한 자리 ('5.0') */
  sound: string;
  screen_format: ScreenFormat;
  /** null: 미확인, 0: 없음 */
  cookie_count: number | null;
  has_kdm: boolean;
  /** YYYY-MM-DDTHH:mm(:ss) 한국 시간 */
  kdm_start: string | null;
  kdm_end: string | null;
  memo: string;
  /** 배급사 이름. 경리 > 배급사에 없는 이름도 적을 수 있다 */
  distributor: string;
  settlement: FilmSettlement;
  /** 주정산 시작 요일 0=월 ~ 6=일 */
  settlement_day: number;
}

export interface SettlementWeekDTO {
  /** 주의 첫날 YYYY-MM-DD */
  start: string;
  done: boolean;
}

export interface FilmDTO extends SaveFilmRequestDTO {
  id: number;
  /** 마지막 상영일. 상영 중이거나 예정이면 null */
  ended_on: string | null;
  /** 배급사 설정까지 반영한 결과 */
  is_weekly: boolean;
  /** 배급사 설정까지 반영한 주정산 시작 요일 0=월 ~ 6=일 */
  week_day: number;
  /** 주정산 영화에서 이미 끝난 주 (오래된 순) */
  weeks: SettlementWeekDTO[];
}

export interface FilmDistributorDTO {
  name: string;
  settlement: 'monthly' | 'weekly';
  settlement_day: number;
  bank: string;
  account_number: string;
  manager: string;
  email: string;
  phone: string;
}

/** 보낸 항목만 바뀐다 */
export interface UpdateFilmsRequestDTO {
  ids: number[];
  distributor?: string;
  settlement?: FilmSettlement;
  settlement_day?: number;
  ended_on?: string | null;
}

export interface FilmListDTO {
  /** 지점의 상영관 수 */
  hall_count: number;
  films: FilmDTO[];
  distributors: FilmDistributorDTO[];
}
