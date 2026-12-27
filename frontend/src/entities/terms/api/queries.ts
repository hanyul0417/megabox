import { useQuery } from '@tanstack/react-query';

import type { TermsDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';

export const useTermsQuery = (enabled = true) =>
  useQuery({
    queryKey: ['terms'],
    queryFn: () => apiClient.get<TermsDTO>({ url: '/api/auth/terms' }),
    enabled,
  });
