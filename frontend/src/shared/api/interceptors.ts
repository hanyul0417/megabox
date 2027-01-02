import { useAuthStore } from '../model/authStore';

import { queryClient } from './queryClient';
import { isLoginExpired, refreshToken } from './refreshToken';

import type { ErrorResponse } from '../types/apiResponse';
import type { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

// ── 공통 인터페이스 ──────────────────────────────────────────────────────
interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

function appendFormData(formData: FormData, key: string, value: unknown) {
  if (value == null) return;
  if (value instanceof File || value instanceof Blob) {
    formData.append(key, value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v) => appendFormData(formData, `${key}[]`, v));
    return;
  }
  if (typeof value === 'object') {
    formData.append(key, JSON.stringify(value));
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-base-to-string
  formData.append(key, String(value));
}

/** 새 Access Token 을 받아 저장한다 */
const renewToken = async (): Promise<string> => {
  const { access_token, expires_in } = await refreshToken();
  const { user, setAuth, setAccessToken } = useAuthStore.getState();
  if (user) setAuth(access_token, user, expires_in);
  else setAccessToken(access_token);
  return access_token;
};

export const requestInterceptor = async (
  config: InternalAxiosRequestConfig,
): Promise<InternalAxiosRequestConfig> => {
  const { accessToken, isTokenExpired } = useAuthStore.getState();
  config.headers = config.headers ?? {};

  // 선제적 토큰 갱신: 만료 임박 시 refresh 엔드포인트·로그인 요청 제외
  const requestUrl = config.url ?? '';
  const skipProactiveRefresh =
    requestUrl.includes('/auth/refresh') || requestUrl.includes('/auth/login');

  if (accessToken && isTokenExpired() && !skipProactiveRefresh) {
    try {
      const newToken = await renewToken();
      (config.headers as Record<string, string>).Authorization = `Bearer ${newToken}`;
    } catch {
      // 선제적 갱신 실패 → 기존 토큰으로 시도, 401 시 reject interceptor에서 처리
      if (accessToken) {
        (config.headers as Record<string, string>).Authorization = `Bearer ${accessToken}`;
      }
    }
  } else if (accessToken) {
    (config.headers as Record<string, string>).Authorization = `Bearer ${accessToken}`;
  }

  // FormData 인스턴스는 Content-Type을 지워서 브라우저가 boundary 포함한 multipart/form-data를 자동 설정하게 함
  // (Axios 1.x가 Content-Type: application/json + FormData 조합에서 파일을 JSON 직렬화해 유실시키는 문제 방지)
  if (config.data instanceof FormData) {
    delete (config.headers as Record<string, string>)['Content-Type'];
    delete (config.headers as Record<string, string>)['content-type'];
    return config;
  }

  // 일반 객체를 multipart/form-data로 변환 (Content-Type 명시된 경우)
  const contentType =
    (config.headers as Record<string, string>)['Content-Type'] ||
    (config.headers as Record<string, string>)['content-type'];

  if (contentType && contentType.includes('multipart/form-data')) {
    const formData = new FormData();
    const dataObj = (config.data as Record<string, unknown>) || {};
    Object.entries(dataObj).forEach(([key, value]) => {
      appendFormData(formData, key, value);
    });
    config.data = formData;
  }

  return config;
};

export const responseInterceptor = (response: AxiosResponse) => response;

// 커스텀 에러 클래스
export class ApiError extends Error {
  code: string;
  status?: number;
  details?: unknown;

  constructor(message: string, code: string, status?: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const clearSession = () => {
  useAuthStore.getState().clearAuth();
  queryClient.clear();
};

export const createRejectInterceptor =
  (axiosInstance: AxiosInstance) =>
  async (error: AxiosError<ErrorResponse>): Promise<AxiosResponse> => {
    if (!error.response) {
      return Promise.reject(new ApiError('네트워크 연결을 확인해주세요.', 'NETWORK_ERROR'));
    }

    const { status, data: errorData } = error.response;
    const originalRequest = error.config as RetryConfig | undefined;

    switch (status) {
      case 401: {
        // 로그인 엔드포인트 또는 기존 레거시 workstatus 엔드포인트(username/password 인증)는
        // refresh 없이 즉시 에러 반환. kiosk/* 엔드포인트는 system JWT를 사용하므로 refresh 허용.
        const requestUrl = error.config?.url ?? '';
        const skipRefresh =
          requestUrl.includes('/auth/login') ||
          (requestUrl.includes('/workstatus/') &&
            !requestUrl.includes('/workstatus/kiosk/') &&
            !requestUrl.includes('/workstatus/my/'));

        if (skipRefresh) {
          const msg =
            typeof errorData?.detail === 'string'
              ? errorData.detail
              : '아이디 또는 비밀번호가 올바르지 않습니다.';
          return Promise.reject(new ApiError(msg, 'UNAUTHORIZED', 401));
        }

        // 요청 config가 없는 경우에만 즉시 실패
        // accessToken이 null이어도 httpOnly 쿠키에 refreshToken이 있을 수 있으므로
        // refresh 시도를 차단하지 않음
        if (!originalRequest) {
          clearSession();
          return Promise.reject(
            new ApiError('인증이 만료되었습니다. 다시 로그인해주세요.', 'UNAUTHORIZED', 401),
          );
        }

        // 이미 재시도한 요청 (Refresh Token도 만료)
        if (originalRequest._retry) {
          clearSession();
          return Promise.reject(
            new ApiError('인증이 만료되었습니다. 다시 로그인해주세요.', 'UNAUTHORIZED', 401),
          );
        }

        originalRequest._retry = true;
        const headers = originalRequest.headers as Record<string, string>;
        try {
          // 이 요청을 보낸 사이에 다른 요청이 이미 갱신했으면 그 토큰을 쓴다
          const { accessToken } = useAuthStore.getState();
          const isRenewed = accessToken && headers.Authorization !== `Bearer ${accessToken}`;
          headers.Authorization = `Bearer ${isRenewed ? accessToken : await renewToken()}`;
        } catch (refreshError) {
          // 인터넷이 끊겼거나 서버가 잠깐 멈춘 것이면 로그인을 유지한다
          if (!isLoginExpired(refreshError)) {
            return Promise.reject(
              new ApiError(
                '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.',
                'NETWORK_ERROR',
              ),
            );
          }
          clearSession();
          return Promise.reject(
            new ApiError('인증이 만료되었습니다. 다시 로그인해주세요.', 'UNAUTHORIZED', 401),
          );
        }
        return axiosInstance(originalRequest);
      }

      case 403: {
        const msg =
          typeof errorData?.detail === 'string' ? errorData.detail : '접근 권한이 없습니다.';
        return Promise.reject(new ApiError(msg, 'FORBIDDEN', 403));
      }

      case 404:
        return Promise.reject(new ApiError('요청한 리소스를 찾을 수 없습니다.', 'NOT_FOUND', 404));

      case 422: {
        let validationMessage = '입력값을 확인해주세요.';
        if (Array.isArray(errorData?.detail)) {
          const firstError = errorData.detail[0];
          if (firstError?.msg) validationMessage = firstError.msg;
        } else if (typeof errorData?.detail === 'string') {
          validationMessage = errorData.detail;
        }
        return Promise.reject(new ApiError(validationMessage, 'VALIDATION_ERROR', 422, errorData));
      }

      case 429:
        return Promise.reject(
          new ApiError(
            typeof errorData?.detail === 'string'
              ? errorData.detail
              : '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
            'TOO_MANY_REQUESTS',
            429,
          ),
        );

      case 500:
        return Promise.reject(
          new ApiError('서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.', 'SERVER_ERROR', 500),
        );

      default: {
        let defaultMessage = '알 수 없는 오류가 발생했습니다.';
        let defaultCode = 'UNKNOWN_ERROR';
        if (typeof errorData?.detail === 'string') {
          defaultMessage = errorData.detail;
        } else if (
          typeof errorData?.detail === 'object' &&
          errorData.detail !== null &&
          'message' in errorData.detail
        ) {
          defaultMessage = (errorData.detail as { code?: string; message: string }).message;
          defaultCode =
            (errorData.detail as { code?: string; message: string }).code ?? defaultCode;
        }
        return Promise.reject(new ApiError(defaultMessage, defaultCode, status));
      }
    }
  };
