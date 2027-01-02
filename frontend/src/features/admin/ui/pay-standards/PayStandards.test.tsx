import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import * as service from '../../api/service';

import PayStandards from './PayStandards';

vi.mock('../../api/service');
// PC 가 바쁠 때 시간 초과로 실패하지 않게 한다
vi.setConfig({ testTimeout: 30000 });
configure({ asyncUtilTimeout: 10000 });

const YEAR = new Date().getFullYear();
const RATE = {
  id: 1,
  year: YEAR - 1,
  national_pension_rate: 4.75,
  health_insurance_rate: 3.595,
  long_term_care_rate: 13.14,
  employment_insurance_rate: 0.9,
};

const renderScreen = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PayStandards />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(service.getHolidays).mockResolvedValue([]);
  vi.mocked(service.getDefaultWages).mockResolvedValue([{ id: 1, year: YEAR - 1, wage: 10000 }]);
  vi.mocked(service.getInsuranceRates).mockResolvedValue([RATE]);
  vi.mocked(service.getPayDates).mockResolvedValue([
    { id: 1, year: YEAR, month: 1, pay_date: `${YEAR}-02-10` },
  ]);
  vi.mocked(service.syncDefaultWage).mockResolvedValue({ id: 2, year: YEAR, wage: 11000 });
});

it('없는 항목만 채우고, 이미 정한 지급일은 바꾸지 않는다', async () => {
  vi.mocked(service.syncHolidays).mockResolvedValue({ year: YEAR, saved: 20 });
  renderScreen();
  fireEvent.click(await screen.findByText('한 번에 채우기'));

  await waitFor(() => expect(service.autoCalculatePayDate).toHaveBeenCalledTimes(11));
  expect(service.syncDefaultWage).toHaveBeenCalledWith(YEAR);
  expect(service.autoCalculatePayDate).not.toHaveBeenCalledWith(
    expect.objectContaining({ month: 1 }),
  );
});

it('공휴일을 가져오지 못하면 지급일을 계산하지 않는다', async () => {
  vi.mocked(service.syncHolidays).mockResolvedValue({ year: YEAR, saved: 0 });
  renderScreen();
  fireEvent.click(await screen.findByText('한 번에 채우기'));

  await waitFor(() => expect(service.syncDefaultWage).toHaveBeenCalled());
  await waitFor(() => expect(screen.getByText('한 번에 채우기')).toBeEnabled());
  expect(service.autoCalculatePayDate).not.toHaveBeenCalled();
});

it('4대보험은 작년 요율을 채워 두고 새로 등록한다', async () => {
  renderScreen();
  fireEvent.click(await screen.findByText('입력'));
  fireEvent.change(screen.getByLabelText('국민연금'), { target: { value: '5' } });
  fireEvent.click(screen.getByText('저장'));

  await waitFor(() =>
    expect(service.createInsuranceRate).toHaveBeenCalledWith({
      year: YEAR,
      national_pension_rate: 5,
      health_insurance_rate: 3.595,
      long_term_care_rate: 13.14,
      employment_insurance_rate: 0.9,
    }),
  );
});

it('자동 계산이 끝나면 창을 닫는다', async () => {
  renderScreen();
  fireEvent.click(await screen.findByText('자동 계산'));
  fireEvent.click(screen.getByText('계산'));

  await waitFor(() => expect(service.autoCalculatePayDate).toHaveBeenCalledTimes(12));
  await waitFor(() => expect(screen.queryByText('계산')).not.toBeInTheDocument());
});
