import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

import { authService } from '../api/service';

import LoginForm from './LoginForm';

vi.mock('../api/service', () => ({ authService: { login: vi.fn() } }));
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(authService.login).mockRejectedValue(new Error('테스트'));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <LoginForm />
      </MemoryRouter>
    </QueryClientProvider>,
  );
});

const fill = () => {
  fireEvent.change(screen.getByPlaceholderText('아이디를 입력하세요'), {
    target: { value: 'crew1' },
  });
  fireEvent.change(screen.getByPlaceholderText('비밀번호를 입력하세요'), {
    target: { value: 'secret12' },
  });
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: '로그인' }));
const sent = () => vi.mocked(authService.login).mock.calls[0][0];

it('자동 로그인이 켜진 채로 로그인한다', async () => {
  fill();
  submit();
  await waitFor(() =>
    expect(sent()).toEqual({ username: 'crew1', password: 'secret12', remember: true }),
  );
});

it('자동 로그인을 끌 수 있다', async () => {
  fill();
  fireEvent.click(screen.getByLabelText('자동 로그인'));
  submit();
  await waitFor(() => expect(sent().remember).toBe(false));
});

it('비워 두면 로그인하지 않고 안내한다', async () => {
  submit();
  expect(await screen.findByText('아이디를 입력해주세요')).toBeTruthy();
  expect(authService.login).not.toHaveBeenCalled();
});
