import { buildCustomerPages, PAPER_SETTINGS } from './printouts';
import ShowPrintout from './ShowPrintout';

const CustomerTimetableManagement = () => (
  <ShowPrintout {...PAPER_SETTINGS.customer} buildPages={buildCustomerPages} />
);

export default CustomerTimetableManagement;
