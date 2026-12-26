import { Construction } from 'lucide-react';

/** 아직 내용이 없는 관리자 화면에 임시로 보여준다 */
const UnderConstruction = () => (
  <div className="flex min-h-[360px] flex-col items-center justify-center gap-2 text-center">
    <Construction className="mb-2 size-12 text-mega-secondary" strokeWidth={1.5} />
    <p className="text-lg font-bold text-gray-900">현재 공사 중입니다</p>
  </div>
);

export default UnderConstruction;
