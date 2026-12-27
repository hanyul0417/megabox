import { buildTimetablePages, PAPER_SETTINGS } from './printouts';
import ShowPrintout from './ShowPrintout';

const TimetableManagement = () => (
  <ShowPrintout {...PAPER_SETTINGS.timetable} buildPages={buildTimetablePages} />
);

export default TimetableManagement;
