/** 시간은 상영일 0시부터 센 분. 자정을 넘기면 1440 이상이다 (25:45 → 1545) */
export interface ShowDTO {
  play_date: string;
  movie: string;
  /** 예: '2D(자막)' */
  kind: string;
  /** 예: '12세이상관람가' */
  rating: string;
  /** 청소년관람불가 */
  is_adult: boolean;
  is_dubbed: boolean;
  hall: string;
  start: number;
  end: number;
}

export interface MovieDurationDTO {
  title: string;
  /** 입장부터 퇴장까지 실제 시간(분). 엑셀의 퇴장시간이 틀린 영화만 저장한다 */
  minutes: number;
}

export interface SaveMovieDurationDTO {
  title: string;
  /** null 이면 수정을 지우고 엑셀 시간을 쓴다 */
  minutes: number | null;
}

export interface UsherMovieDTO {
  title: string;
  /** 마이너스 시간 — 퇴장시간 몇 분 전에 문을 여는지 */
  minutes: number;
}
