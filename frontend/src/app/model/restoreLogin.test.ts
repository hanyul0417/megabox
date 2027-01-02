import axios, { AxiosError } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { restoreLogin } from './restoreLogin';

import { useAuthStore } from '@/shared/model/authStore';

const TOKEN = { data: { access_token: 'new', expires_in: 900 } };
const unauthorized = new AxiosError('만료', undefined, undefined, null, { status: 401 } as never);

beforeEach(() => {
  vi.useFakeTimers();
  useAuthStore.getState().clearAuth();
  vi.spyOn(axios, 'get').mockResolvedValue({ data: { id: 1 } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const run = async () => {
  const result = restoreLogin();
  await vi.runAllTimersAsync();
  return result;
};

it('잠깐 연결이 안 되면 다시 시도해 로그인을 되살린다', async () => {
  vi.spyOn(axios, 'post').mockRejectedValueOnce(new AxiosError('끊김')).mockResolvedValue(TOKEN);
  expect(await run()).toBe('ready');
  expect(useAuthStore.getState().isAuthenticated).toBe(true);
});

it('로그인 기간이 끝났으면 다시 시도하지 않는다', async () => {
  const post = vi.spyOn(axios, 'post').mockRejectedValue(unauthorized);
  expect(await run()).toBe('ready');
  expect(post).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
});

it('계속 연결되지 않으면 로그인 화면 대신 안내를 띄우게 알린다', async () => {
  vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('끊김'));
  expect(await run()).toBe('offline');
});
