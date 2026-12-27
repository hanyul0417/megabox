import { FormCard } from '@/features/login';
import Logo from '@/shared/assets/logo/Megabox_Logo_Indigo.png';
import { HillScene } from '@/shared/components/ui/HillScene';

const STORE_NAME = import.meta.env.VITE_STORE_NAME as string | undefined;

const LoginPage = () => {
  return (
    <div className="flex min-h-dvh flex-col bg-white md:flex-row">
      {/* ── 브랜드 패널: 모바일은 상단, md 이상은 좌측 ── */}
      <div className="relative flex h-64 shrink-0 flex-col overflow-hidden bg-mega-light px-6 pt-[max(1.75rem,env(safe-area-inset-top))] md:h-auto md:min-h-dvh md:w-[52%] md:p-12 lg:w-[58%] lg:p-16">
        <HillScene className="absolute inset-x-0 bottom-0 h-[62%] w-full md:h-[58%]" />
        <img src={Logo} alt="MEGABOX" className="relative h-5 w-auto self-start md:h-7" />
        <h1 className="relative mt-6 text-[28px] leading-[1.25] font-bold text-gray-900 md:mt-14 md:text-[44px] lg:text-[54px]">
          메가박스 {STORE_NAME}
          <br />
          크루 커뮤니티
        </h1>
      </div>

      {/* ── 폼 패널 ── */}
      <div className="flex flex-1 flex-col">
        <div className="flex flex-1 items-start justify-center px-6 py-8 md:items-center md:px-10">
          <div className="w-full max-w-sm">
            <FormCard />
          </div>
        </div>
        <p className="pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-xs text-gray-400">
          © 2026 Megabox. All rights reserved.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
