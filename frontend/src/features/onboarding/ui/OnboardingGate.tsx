import { useSkipStore } from '../model/skipStore';

import ConsentStep from './ConsentStep';
import DetailsStep from './DetailsStep';

import type { User } from '@/entities/user/model/user';
import type { ReactNode } from 'react';

interface OnboardingGateProps {
  user: User;
  /** 동의하지 않고 나갈 수 있는 로그아웃 버튼 */
  logout: ReactNode;
  children: ReactNode;
}

/** 약관 동의와 정보 입력이 끝나야 children 을 보여준다 */
const OnboardingGate = ({ user, logout, children }: OnboardingGateProps) => {
  const { skippedUserId, skip } = useSkipStore();
  const showDetails = user.needs_details && skippedUserId !== user.id;

  if (!user.needs_consent && !showDetails) return children;

  return (
    <div className="flex min-h-dvh flex-col items-center bg-app-bg px-4 py-8 sm:justify-center">
      <main className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-5 sm:p-8">
        {user.needs_consent ? <ConsentStep /> : <DetailsStep onSkip={() => skip(user.id)} />}
      </main>
      <div className="mt-4">{logout}</div>
    </div>
  );
};

export default OnboardingGate;
