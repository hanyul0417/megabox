import axios from 'axios';

import type { User } from '@/entities/user/model/user';

import { BASE_URL } from '@/shared/api/env';
import { isLoginExpired, refreshToken } from '@/shared/api/refreshToken';
import { useAuthStore } from '@/shared/model/authStore';

/** 서버에 연결하지 못하면 다시 시도하기까지 기다리는 시간 */
const RETRY_DELAYS = [1_000, 3_000];

/**
 * 앱을 열 때 쿠키로 로그인을 되살린다.
 * ready: 확인 끝 (로그인하지 않은 상태 포함), offline: 서버에 연결하지 못해 알 수 없음
 */
export const restoreLogin = async (): Promise<'ready' | 'offline'> => {
  for (let attempt = 0; ; attempt++) {
    try {
      const { access_token, expires_in } = await refreshToken();
      const { data: user } = await axios.get<User>(`${BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${access_token}` },
        timeout: 10_000,
      });
      useAuthStore.getState().setAuth(access_token, user, expires_in);
      return 'ready';
    } catch (error) {
      if (isLoginExpired(error)) return 'ready';
      if (attempt >= RETRY_DELAYS.length) return 'offline';
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS[attempt]));
    }
  }
};
