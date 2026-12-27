import { buildCustomerTimetables } from '../model/customerTimetable';
import { buildTimetables } from '../model/timetable';
import { buildDays } from '../model/usherSchedule';

import CustomerTimetableSheet from './CustomerTimetableSheet';
import TimetableSheet from './TimetableSheet';
import UsherScheduleSheet from './UsherScheduleSheet';

import type { PagePrintProps } from './PagePrint';
import type { ShowDTO } from '../api/dto';

type Pages = PagePrintProps['pages'];

/** 출력물별 용지 설정. 개별 화면과 '한번에 출력' 이 같이 쓴다 */
export const PAPER_SETTINGS = {
  usher: { paper: 'A4', orientation: 'landscape', copies: 2 },
  timetable: { paper: 'A4', orientation: 'landscape', copies: 1 },
  customer: { paper: 'A3', orientation: 'portrait', copies: 1 },
} as const satisfies Record<string, Omit<PagePrintProps, 'pages'>>;

export const buildUsherPages = (
  shows: ShowDTO[],
  minutesByMovie: ReadonlyMap<string, number>,
): Pages =>
  buildDays(shows, minutesByMovie).map((day) => ({
    key: day.date,
    content: <UsherScheduleSheet day={day} />,
  }));

export const buildTimetablePages = (shows: ShowDTO[]): Pages =>
  buildTimetables(shows).map((timetable) => ({
    key: timetable.date,
    content: <TimetableSheet timetable={timetable} />,
  }));

export const buildCustomerPages = (shows: ShowDTO[]): Pages =>
  buildCustomerTimetables(shows).map((timetable) => ({
    key: timetable.date,
    content: <CustomerTimetableSheet timetable={timetable} />,
  }));
