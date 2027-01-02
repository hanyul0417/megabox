import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useAuthStore } from '../model/authStore';

import { axiosInstance } from './apiClients';

const reply = (config: InternalAxiosRequestConfig, status: number, data: unknown = {}) => {
  const response = { data, status, statusText: '', headers: {}, config };
  return status < 400
    ? Promise.resolve(response)
    : Promise.reject(new AxiosError('실패', undefined, config, null, response));
};

/** 서버가 받아 주는 토큰 */
let valid: string;
const refresh = vi.fn();

beforeEach(() => {
  valid = 'new';
  refresh.mockReset();
  vi.spyOn(axios, 'post').mockImplementation(refresh);
  axiosInstance.defaults.adapter = (config) =>
    reply(config, config.headers.Authorization === `Bearer ${valid}` ? 200 : 401, 'ok');
  useAuthStore.getState().setAuth('old', { id: 1 } as never, 900);
});
afterEach(() => vi.restoreAllMocks());

it('여러 요청이 함께 만료돼도 한 번만 갱신하고 모두 다시 보낸다', async () => {
  refresh.mockResolvedValue({ data: { access_token: 'new', expires_in: 900 } });
  const results = await Promise.all(['/a', '/b', '/c'].map((url) => axiosInstance.get(url)));
  expect(results.map(({ data }) => data as string)).toEqual(['ok', 'ok', 'ok']);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState().accessToken).toBe('new');
});

it('서버가 잠깐 멈추거나 인터넷이 끊기면 로그아웃하지 않는다', async () => {
  for (const error of [
    new AxiosError('timeout'),
    new AxiosError('실패', undefined, undefined, null, { status: 502 } as never),
  ]) {
    refresh.mockRejectedValue(error);
    await expect(axiosInstance.get('/a')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  }
});

it('로그인 기간이 끝났으면 로그아웃한다', async () => {
  refresh.mockRejectedValue(
    new AxiosError('만료', undefined, undefined, null, { status: 401 } as never),
  );
  await expect(axiosInstance.get('/a')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
});
