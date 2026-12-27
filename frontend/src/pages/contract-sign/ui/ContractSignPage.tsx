import { useParams } from 'react-router';

import SignContract from '@/features/contract/ui/SignContract';

/** 근로계약서 서명 링크 (로그인 불필요) */
const ContractSignPage = () => {
  const { token = '' } = useParams();

  return (
    <div className="flex min-h-dvh justify-center bg-app-bg px-4 py-6 sm:py-12">
      <main className="h-fit w-full max-w-2xl rounded-2xl border border-gray-200 bg-white p-5 sm:p-8">
        <SignContract token={token} />
      </main>
    </div>
  );
};

export default ContractSignPage;
