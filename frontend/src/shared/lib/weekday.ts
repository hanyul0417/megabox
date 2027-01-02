/** 0=월 ~ 6=일 */
export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const;

/** 시작 요일로 한 주를 적는다. 1 → '화~월' */
export const formatWeekRange = (startDay: number) =>
  `${WEEKDAYS[startDay]}~${WEEKDAYS[(startDay + 6) % 7]}`;
