import { buildTimetables } from '../model/timetable';

import ShowPrintout from './ShowPrintout';
import TimetableSheet from './TimetableSheet';

import type { ShowDTO } from '../api/dto';

const buildPages = (shows: ShowDTO[]) =>
  buildTimetables(shows).map((timetable) => ({
    key: timetable.date,
    content: <TimetableSheet timetable={timetable} />,
  }));

const TimetableManagement = () => <ShowPrintout buildPages={buildPages} />;

export default TimetableManagement;
