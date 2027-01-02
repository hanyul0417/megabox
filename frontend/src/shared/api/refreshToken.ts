import axios from 'axios';

import { AUTH_ORIGIN } from './env';

interface RefreshTokenResponse {
  access_token: string;
  expires_in: number;
}

let inFlight: Promise<RefreshTokenResponse> | null = null;

/** httpOnly 쿠키로 Access Token 을 다시 받는다. 동시에 불러도 요청은 한 번만 보낸다 */
export const refreshToken = () => {
  inFlight ??= axios
    .post<RefreshTokenResponse>(`${AUTH_ORIGIN}/api/auth/refresh`, null, {
      withCredentials: true,
      timeout: 10_000,
    })
    .then(({ data }) => data)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
};

/** 로그인이 정말 끝났는지. 인터넷이 끊기거나 서버가 잠깐 멈춘 것은 로그아웃으로 보지 않는다 */
export const isLoginExpired = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 401;
