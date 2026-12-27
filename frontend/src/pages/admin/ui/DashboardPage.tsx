import DashboardCard from './DashboardCard';

import HandoverSummary from '@/features/handover/ui/HandoverSummary';
import PrintAll from '@/features/printout/ui/PrintAll';
import { ADMIN_ROUTES } from '@/shared/constants/routes';

/**
 * 관리자 대시보드. 항목을 늘리려면 DashboardCard 를 추가한다.
 * 카드가 하나면 전체 폭, 둘 이상이면 넓은 화면에서 두 칸씩 놓인다.
 */
const DashboardPage = () => (
  <div className="grid items-start gap-5 2xl:grid-cols-2 2xl:*:only:col-span-full">
    <DashboardCard title="인수인계" to={ADMIN_ROUTES.HANDOVER}>
      <HandoverSummary />
    </DashboardCard>
    <DashboardCard title="출력물 한번에 출력" to={ADMIN_ROUTES.PRINT_ALL}>
      <div className="p-4 sm:p-6">
        <PrintAll compact />
      </div>
    </DashboardCard>
  </div>
);

export default DashboardPage;
