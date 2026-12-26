import { buildCustomerTimetables } from '../model/customerTimetable';

import CustomerTimetableSheet from './CustomerTimetableSheet';
import ShowPrintout from './ShowPrintout';

import type { ShowDTO } from '../api/dto';

const buildPages = (shows: ShowDTO[]) =>
  buildCustomerTimetables(shows).map((timetable) => ({
    key: timetable.date,
    content: <CustomerTimetableSheet timetable={timetable} />,
  }));

const CustomerTimetableManagement = () => (
  <ShowPrintout paper="A3" orientation="portrait" buildPages={buildPages} />
);

export default CustomerTimetableManagement;
