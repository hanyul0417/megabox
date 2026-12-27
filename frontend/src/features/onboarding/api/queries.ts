import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import type { ConsentDTO } from '@/entities/terms/api/dto';
import type { User } from '@/entities/user/model/user';

import { apiClient } from '@/shared/api/apiClients';
import { getErrorMessage } from '@/shared/api/error';

export interface MyDetailsRequestDTO {
  ssn: string;
  bank_name?: string;
  account_number?: string;
  health_cert_expire?: string;
}

/** 두 요청 모두 바뀐 내 정보를 돌려주므로 바로 다음 화면으로 넘어간다 */
const useOnboardingMutation = <T>(url: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: T) => apiClient.post<User>({ url, data }),
    onSuccess: (user) => {
      qc.setQueryData(['me'], user);
      void qc.invalidateQueries({ queryKey: ['mypage'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
};

export const useAgreeTermsMutation = () =>
  useOnboardingMutation<ConsentDTO>('/api/auth/me/consent');
export const useSaveDetailsMutation = () =>
  useOnboardingMutation<MyDetailsRequestDTO>('/api/auth/me/details');
