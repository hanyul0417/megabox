import { Building2, Calculator, FolderOpen, Headset, LayoutDashboard, Popcorn } from 'lucide-react';

import { PEER_BRANCH } from './brand';

import type { LucideIcon } from 'lucide-react';

import { ADMIN_ROUTES } from '@/shared/constants/routes';

/** 사이드바에 처리 대기 건수를 표시하는 메뉴 */
export type AdminBadgeKey = 'signups' | 'requests' | 'branchRequests' | 'branchChat';

interface AdminMenuItemShape {
  key: string;
  label: string;
  path: string;
  /** 페이지 제목 아래에 표시되는 설명 */
  description: string;
  badge?: AdminBadgeKey;
  /** 'plain' 이면 흰 배경 패널 없이 화면을 그대로 렌더링한다 */
  surface?: 'panel' | 'plain';
}

interface AdminMenuFolderShape<Item = AdminMenuItemShape> {
  key: string;
  label: string;
  items: readonly Item[];
}

interface AdminMenuSectionShape<Item = AdminMenuItemShape> {
  key: string;
  label: string;
  icon: LucideIcon;
  /** 폴더 없이 업무 바로 아래에 두는 화면. 폴더보다 아래에 보인다 */
  items: readonly Item[];
  folders: readonly AdminMenuFolderShape<Item>[];
}

/** 폴더에 속하지 않고 사이드바 맨 위에 고정되는 화면 */
const DASHBOARD = {
  key: 'dashboard',
  label: '대시보드',
  path: ADMIN_ROUTES.DASHBOARD,
  description: '최근 업무 현황을 한눈에 확인합니다.',
  surface: 'plain',
  icon: LayoutDashboard,
} as const satisfies AdminMenuItemShape & { icon: LucideIcon };

/**
 * 관리자 화면 메뉴 (업무 > 폴더 > 화면)
 * 사이드바, 라우트, 페이지 제목이 모두 이 설정에서 만들어진다.
 *
 * 새 화면을 추가하려면
 *  1. shared/constants/routes.ts 의 ADMIN_ROUTES 에 경로 추가
 *  2. 여기 알맞은 업무의 folders (폴더 없이 두려면 items) 에 항목 추가
 *  3. app/routes/adminRoutes.tsx 의 ADMIN_SCREENS 에 화면 연결 (빠뜨리면 타입 에러)
 */
const SECTIONS = [
  {
    key: 'common',
    label: '공용',
    icon: FolderOpen,
    items: [
      {
        key: 'printouts',
        label: '출력물',
        path: ADMIN_ROUTES.PRINTOUTS,
        description:
          '상영시간표 엑셀을 한 번 올려 어셔 스케줄, 상영시간표, 타임테이블을 차례로 출력합니다.',
      },
      {
        key: 'handover',
        label: '인수인계',
        path: ADMIN_ROUTES.HANDOVER,
        description: '근무 중 전달할 내용을 남기고 댓글로 확인합니다. 관리자만 볼 수 있습니다.',
        surface: 'plain',
      },
      {
        key: 'shared-files',
        label: '자료실',
        path: ADMIN_ROUTES.SHARED_FILES,
        description: '파일을 설명과 함께 저장합니다. 관리자만 볼 수 있습니다.',
      },
      {
        key: 'films',
        label: '영화목록',
        path: ADMIN_ROUTES.FILMS,
        description: '입고된 영화 파일과 상영관 전송, KDM 기간을 관리합니다.',
      },
      {
        key: 'lost-found',
        label: '분실물',
        path: ADMIN_ROUTES.LOST_FOUND,
        description: '출퇴근 화면에서 등록한 습득물과 분실 접수를 조회하고 처리합니다.',
      },
    ],
    folders: [],
  },
  {
    // 내용은 두 지점이 함께 쓴다
    key: 'branch',
    label: '지점 소통',
    icon: Building2,
    items: [
      {
        key: 'branch-requests',
        label: '개발의뢰',
        path: ADMIN_ROUTES.BRANCH_REQUESTS,
        description:
          '필요한 기능이나 오류를 의뢰하고 댓글로 소통합니다. 두 지점 관리자가 함께 봅니다.',
        badge: 'branchRequests',
      },
      {
        key: 'branch-chat',
        label: '채팅',
        path: ADMIN_ROUTES.BRANCH_CHAT,
        description: `${PEER_BRANCH} 관리자와 대화합니다. 전체 채팅은 두 지점 관리자가 모두 보고, 1:1 채팅은 두 사람만 봅니다.`,
        badge: 'branchChat',
        surface: 'plain',
      },
    ],
    folders: [],
  },
  {
    key: 'accounting',
    label: '경리',
    icon: Calculator,
    items: [
      {
        key: 'distributors',
        label: '배급사',
        path: ADMIN_ROUTES.DISTRIBUTORS,
        description: '배급사별 계좌와 부금담당자 연락처를 관리합니다.',
      },
    ],
    folders: [],
  },
  {
    key: 'concession',
    label: '매점',
    icon: Popcorn,
    items: [
      {
        key: 'concession-stock',
        label: '재고',
        path: ADMIN_ROUTES.CONCESSION_STOCK,
        description: '업체별로 월 재고와 로스, 금액을 관리합니다.',
      },
      {
        key: 'concession-orders',
        label: '발주',
        path: ADMIN_ROUTES.CONCESSION_ORDERS,
        description:
          '최소 수량보다 부족한 품목을 추천받아 업체별로 발주합니다. 발주한 품목은 입고 메뉴에서 들어왔는지 확인합니다.',
      },
      {
        key: 'concession-receipts',
        label: '입고',
        path: ADMIN_ROUTES.CONCESSION_RECEIPTS,
        description: '발주한 품목이 들어왔는지 확인합니다. 확인한 수량은 재고에 바로 반영됩니다.',
      },
      {
        key: 'concession-sales',
        label: '판매',
        path: ADMIN_ROUTES.CONCESSION_SALES,
        description: '상품별 월 판매수량을 넣으면 구성에 따라 재고에서 차감됩니다.',
      },
      {
        key: 'concession-products',
        label: '상품',
        path: ADMIN_ROUTES.CONCESSION_PRODUCTS,
        description: '판매 상품과, 팔 때 재고에서 빠질 구성을 관리합니다.',
      },
    ],
    folders: [],
  },
  {
    key: 'cs',
    label: 'CS',
    icon: Headset,
    items: [],
    folders: [
      {
        key: 'approvals',
        label: '승인',
        items: [
          {
            key: 'signups',
            label: '가입 승인',
            path: ADMIN_ROUTES.SIGNUPS,
            description: '승인 전까지 신청자는 서비스를 이용할 수 없습니다.',
            badge: 'signups',
          },
          {
            key: 'requests',
            label: '휴무·교대 승인',
            path: ADMIN_ROUTES.REQUESTS,
            description: '휴무, 근무교대, 고정휴무 신청을 처리합니다.',
            badge: 'requests',
          },
        ],
      },
      {
        key: 'staff',
        label: '직원',
        items: [
          {
            key: 'users',
            label: '직원 관리',
            path: ADMIN_ROUTES.USERS,
            description: '직원 계정을 생성하고 정보를 관리합니다.',
          },
          {
            key: 'contracts',
            label: '근로계약서',
            path: ADMIN_ROUTES.CONTRACTS,
            description: '근로계약서를 작성해 링크로 보내고 전자서명을 받습니다.',
          },
          {
            key: 'resignations',
            label: '사직서',
            path: ADMIN_ROUTES.RESIGNATIONS,
            description: '직원에게 링크를 보내 사직서를 받습니다.',
          },
          {
            key: 'attendance',
            label: '근태 관리',
            path: ADMIN_ROUTES.ATTENDANCE,
            description:
              '출퇴근 기록을 직원별, 날짜별로 확인하고 고칩니다. 고치면 그 달 급여도 다시 계산됩니다.',
          },
          {
            key: 'attendance-issues',
            label: '근태 이상',
            path: ADMIN_ROUTES.ATTENDANCE_ISSUES,
            description:
              '스케줄과 실제로 찍은 시각을 비교해 크루·리더의 지각, 미출근, 퇴근 누락을 모아 보여줍니다. 수정은 근태 관리에서 합니다.',
          },
          {
            key: 'payroll',
            label: '급여 관리',
            path: ADMIN_ROUTES.PAYROLL,
            description: '직원별 급여 이력을 조회합니다.',
          },
          {
            key: 'uniforms',
            label: '유니폼 관리',
            path: ADMIN_ROUTES.UNIFORMS,
            description: '유니폼 지급 현황과 재고를 관리합니다.',
          },
          {
            key: 'fixed-dayoffs',
            label: '고정 휴무',
            path: ADMIN_ROUTES.FIXED_DAYOFFS,
            description: '직원별 고정 휴무 요일을 관리합니다.',
          },
        ],
      },
      {
        key: 'pay-standards',
        label: '급여 기준',
        items: [
          {
            key: 'holidays',
            label: '공휴일',
            path: ADMIN_ROUTES.HOLIDAYS,
            description: '공휴일을 등록하면 급여 계산 시 자동으로 반영됩니다.',
          },
          {
            key: 'insurance',
            label: '4대보험 요율',
            path: ADMIN_ROUTES.INSURANCE,
            description:
              '건강보험, 장기요양보험, 고용보험, 국민연금 요율을 설정합니다. 급여 계산에 자동으로 반영됩니다.',
          },
          {
            key: 'minimum-wage',
            label: '최저시급',
            path: ADMIN_ROUTES.MINIMUM_WAGE,
            description: '최저임금위원회 기준으로 연도별 최저시급을 불러와 등록합니다.',
          },
          {
            key: 'pay-dates',
            label: '급여 지급일',
            path: ADMIN_ROUTES.PAY_DATES,
            description:
              '월별 급여 지급일을 자동 계산하거나 직접 설정합니다. 주말·공휴일은 직전 평일로 자동 조정됩니다.',
          },
        ],
      },
      {
        key: 'operations',
        label: '운영',
        items: [
          {
            key: 'shift-presets',
            label: '시프트 프리셋',
            path: ADMIN_ROUTES.SHIFT_PRESETS,
            description: '스케줄 생성 시 표시되는 빠른 선택 버튼을 관리합니다.',
          },
          {
            key: 'work-rules',
            label: '기본 설정',
            path: ADMIN_ROUTES.WORK_RULES,
            description: '휴무 한도, 소정근로시간, 연차수당 지급 방식을 설정합니다.',
          },
          {
            key: 'broadcast',
            label: '알림 발송',
            path: ADMIN_ROUTES.BROADCAST,
            description: '전체 직원 또는 특정 직원에게 알림을 보냅니다.',
          },
          {
            key: 'audit-logs',
            label: '변경 이력',
            path: ADMIN_ROUTES.AUDIT_LOGS,
            description: '가입 승인, 직원 정보와 시급 변경, 계약서 삭제를 누가 했는지 확인합니다.',
          },
        ],
      },
    ],
  },
] as const satisfies readonly AdminMenuSectionShape[];

export type AdminMenuKey =
  | typeof DASHBOARD.key
  | (typeof SECTIONS)[number]['items'][number]['key']
  | (typeof SECTIONS)[number]['folders'][number]['items'][number]['key'];

export interface AdminMenuItem extends AdminMenuItemShape {
  key: AdminMenuKey;
}

export type AdminMenuFolder = AdminMenuFolderShape<AdminMenuItem>;
export type AdminMenuSection = AdminMenuSectionShape<AdminMenuItem>;

export const ADMIN_DASHBOARD = DASHBOARD;
export const ADMIN_MENU: readonly AdminMenuSection[] = SECTIONS;

/** 업무에 속한 모든 화면 (폴더 안 포함) */
export const getSectionItems = (section: AdminMenuSection): AdminMenuItem[] => [
  ...section.folders.flatMap((folder) => folder.items),
  ...section.items,
];

/** 폴더 구조를 펼친 전체 화면 목록 */
export const ADMIN_MENU_ITEMS: readonly AdminMenuItem[] = [
  DASHBOARD,
  ...ADMIN_MENU.flatMap(getSectionItems),
];
