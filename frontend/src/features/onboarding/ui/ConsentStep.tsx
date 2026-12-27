import { useState } from 'react';

import { useAgreeTermsMutation } from '../api/queries';

import { useTermsQuery } from '@/entities/terms/api/queries';
import { NOT_AGREED, toConsent } from '@/entities/terms/model/agreement';
import TermsAgreement from '@/entities/terms/ui/TermsAgreement';
import { Button } from '@/shared/components/ui/button';
import QueryState from '@/shared/components/ui/QueryState';
import { Spinner } from '@/shared/components/ui/spinner';

/** 이미 가입한 직원의 약관 동의 */
const ConsentStep = () => {
  const termsQuery = useTermsQuery();
  const [agreed, setAgreed] = useState(NOT_AGREED);
  const agreeMutation = useAgreeTermsMutation();
  const consent = toConsent(termsQuery.data, agreed);

  return (
    <>
      <h1 className="text-xl font-bold text-gray-900">약관을 확인해 주세요</h1>
      <p className="mt-2 text-[15px] text-gray-600">
        계속 이용하려면 필수 항목에 동의해 주세요. 연락처와 생년월일은 공개에 동의한 경우에만
        동료에게 보입니다.
      </p>
      <div className="mt-6">
        <QueryState query={termsQuery}>
          <TermsAgreement
            items={termsQuery.data?.items ?? []}
            value={agreed}
            onChange={setAgreed}
          />
        </QueryState>
      </div>
      <Button
        size="lg"
        className="mt-6 w-full"
        disabled={!consent || agreeMutation.isPending}
        onClick={() => consent && agreeMutation.mutate(consent)}
      >
        {agreeMutation.isPending ? <Spinner className="size-4" /> : '동의하고 계속하기'}
      </Button>
    </>
  );
};

export default ConsentStep;
