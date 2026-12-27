import { useState } from 'react';

import LoginForm from './LoginForm';
import { RegisterFunnel } from './RegisterFunnel';

type Mode = 'login' | 'register';

const FormCard = () => {
  const [mode, setMode] = useState<Mode>('login');

  return (
    <div className="w-full">
      {mode === 'login' ? (
        <div className="flex flex-col gap-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 md:text-[28px]">로그인</h2>
            <p className="mt-1.5 text-[15px] text-gray-500">아이디와 비밀번호를 입력하세요.</p>
          </div>

          <LoginForm />

          <p className="text-center text-[15px] text-gray-500">
            아직 계정이 없나요?
            <button
              type="button"
              onClick={() => setMode('register')}
              className="ml-1 rounded-md px-1.5 py-2 font-semibold text-mega transition-colors hover:bg-mega-soft"
            >
              가입 신청하기
            </button>
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 md:text-[28px]">가입 신청</h2>
            <p className="mt-1.5 text-[15px] text-gray-500">
              관리자가 승인하면 바로 이용할 수 있습니다.
            </p>
          </div>

          <RegisterFunnel onBack={() => setMode('login')} />
        </div>
      )}
    </div>
  );
};

export default FormCard;
