import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';

import { createHandover, getHandoverParts } from '../api/service';

import HandoverForm from './HandoverForm';

import { useAuthStore } from '@/shared/model/authStore';

vi.mock('../api/service');
// PC 가 바쁠 때 시간 초과로 실패하지 않게 한다
vi.setConfig({ testTimeout: 15000 });
// jsdom 에는 체크박스가 쓰는 ResizeObserver 가 없다
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const ADMINS = ['김하나', '이둘', '박셋'].map((name, i) => ({ id: i + 1, name, color: null }));
const button = (name: string) => screen.getByRole('button', { name });
const checkbox = (name: string | RegExp) => screen.getByRole('checkbox', { name });

beforeEach(() => {
  useAuthStore.setState({ user: { id: 1 } as never });
  vi.mocked(createHandover)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(getHandoverParts).mockResolvedValue([
    { id: null, name: '영사' },
    { id: 7, name: '시설' },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <HandoverForm admins={ADMINS} defaultDate="2027-01-01" />
    </QueryClientProvider>,
  );
});

it('파트와 확인할 사람을 모두 정해야 등록할 수 있다', async () => {
  const user = userEvent.setup();
  await user.type(screen.getByRole('combobox'), '필름 교체');
  await user.click(await screen.findByRole('button', { name: '영사' }));
  expect(button('등록')).toBeDisabled();

  // 전체는 본인을 빼고 선택하며, 한 명을 빼면 나머지를 지정한 것이 된다
  await user.click(checkbox(/^전체/));
  expect(checkbox('이둘')).toBeChecked();
  expect(checkbox('김하나 (나)')).not.toBeChecked();
  await user.click(checkbox('이둘'));
  expect(checkbox(/^전체/)).not.toBeChecked();
  await user.click(checkbox('박셋'));
  expect(button('등록')).toBeDisabled();

  await user.click(checkbox('박셋'));
  await user.click(checkbox('김하나 (나)'));
  await user.click(button('등록'));
  await waitFor(() => expect(createHandover).toHaveBeenCalledOnce());
  expect(vi.mocked(createHandover).mock.calls[0][0]).toMatchObject({
    content: '필름 교체',
    part: '영사',
    confirm_all: false,
    confirm_user_ids: [1, 3],
  });
  // 등록한 뒤에는 다시 미설정
  await waitFor(() => expect(checkbox('박셋')).not.toBeChecked());
});

it('@ 를 입력해 관리자를 태그한다', async () => {
  const user = userEvent.setup();
  const content = screen.getByRole('combobox');
  await user.type(content, '확인 @이');
  expect(screen.getAllByRole('option')).toHaveLength(1);
  await user.keyboard('{Enter}');
  expect(content).toHaveValue('확인 @이둘 ');
  expect(screen.queryByRole('option')).toBeNull();
});

it('기본 파트는 삭제 버튼이 없다', async () => {
  const user = userEvent.setup();
  await screen.findByRole('button', { name: '시설' });
  await user.click(button('파트 관리'));
  expect(button('시설 파트 삭제')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '영사 파트 삭제' })).toBeNull();
});
