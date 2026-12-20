export interface ShowtimeDateDTO {
  date: string; // YYYYMMDD
  label: string; // "오늘", "내일", "화" ...
  is_weekend: boolean;
  holiday_name: string | null;
  has_schedule: boolean;
}

export interface ShowItemDTO {
  schedule_no: string;
  movie_no: string;
  movie_name: string;
  rating: string;
  rating_code: string;
  play_kind: string;
  screen_no: string;
  screen_name: string;
  seq: number;
  start: string; // HH:MM (자정 이후는 24:00 이상)
  end: string;
  runtime: number | null;
  rest_seats: number;
  total_seats: number;
  bookable: boolean;
  poster_url: string | null;
}

export interface ShowtimeResponseDTO {
  branch_no: string;
  branch_name: string;
  play_date: string;
  dates: ShowtimeDateDTO[];
  shows: ShowItemDTO[];
  fetched_at: string;
  is_stale: boolean;
}
