import logo from '@/shared/assets/logo/Megabox_Logo_Indigo.png';

const Loading = () => {
  return (
    <div
      role="status"
      className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-mega-light"
    >
      <img src={logo} alt="MEGABOX" className="h-7" />
      <div className="size-7 animate-spin rounded-full border-[3px] border-mega/20 border-t-mega" />
      <p className="text-sm text-gray-600">로그인 상태를 확인하고 있습니다</p>
    </div>
  );
};

export default Loading;
