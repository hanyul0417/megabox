import LostFoundPanel from '@/features/lost-found/ui/LostFoundPanel';
import { WorkStatusPanel } from '@/features/work-status/ui/WorkStatusPanel';

/**
 * 근태 입력 페이지 — 키오스크/태블릿/모바일 지원
 * 로그인 없이 직원 선택 → 액션 버튼 탭으로 3초 내 근태 입력 가능
 */
const WorkStatusPage = () => {
  return <WorkStatusPanel aside={<LostFoundPanel />} />;
};

export default WorkStatusPage;
