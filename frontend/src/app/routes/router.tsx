import { createBrowserRouter, Navigate } from 'react-router';

import { ROUTES } from '../../shared/constants/routes';
import ClassicTheme from '../layouts/ClassicTheme';
import { Layout } from '../layouts/Layout';
import PublicLayout from '../layouts/PublicLayout';
import SystemLayOut from '../layouts/SystemLayOut';

import { adminRoute } from './adminRoutes';
import { AuthRoute } from './AuthRoute';
import HomeRoute from './HomeRoute';

import { NotFoundPage } from '@/pages/404';
import { ApplyPage, ApplyDayoffTab, ApplyFixedDayoffTab, ApplyShiftTab } from '@/pages/apply';
import { ChatPage } from '@/pages/chat';
import {
  Communiity,
  DayoffPage,
  DayoffDetailPage,
  FreeboardPage,
  FreeBoardDetail,
  ManualPage,
  ManualDetail,
  NoticePage,
  NoticeDetail,
  ShiftPage,
  ShiftDetailPage,
} from '@/pages/community';
import CommunityPage from '@/pages/community/ui/CommunityPage';
import { ContractSignPage } from '@/pages/contract-sign';
import { LoginPage } from '@/pages/login';
import { MyPage } from '@/pages/mypage';
import PayPage from '@/pages/payroll/PayPage';
import { SchedulePage } from '@/pages/schedule';
import { ShowtimePage } from '@/pages/showtime';
import { WorkStatusPage } from '@/pages/work-status';

export const router = createBrowserRouter([
  {
    path: ROUTES.ROOT,
    element: (
      <AuthRoute isPublic>
        <PublicLayout />
      </AuthRoute>
    ),
    children: [
      {
        path: ROUTES.LOGIN,
        element: (
          <ClassicTheme>
            <LoginPage />
          </ClassicTheme>
        ),
      },
      {
        path: ROUTES.NOT_FOUND,
        element: <NotFoundPage />,
      },
    ],
  },

  // 근로계약서 서명 - 링크와 비밀번호로만 열며 로그인 여부와 관계없다
  {
    path: ROUTES.CONTRACT_SIGN,
    element: (
      <ClassicTheme>
        <ContractSignPage />
      </ClassicTheme>
    ),
  },

  // Work Status - 시스템 계정 전용 (다른 계정도 접근 가능)
  {
    path: ROUTES.WORK_STATUS,
    element: (
      <AuthRoute allowSystem>
        <ClassicTheme>
          <SystemLayOut />
        </ClassicTheme>
      </AuthRoute>
    ),
    children: [
      {
        index: true,
        element: <WorkStatusPage />,
      },
    ],
  },

  // 관리자 화면 - 별도 레이아웃·테마 (adminRoutes.tsx)
  adminRoute,

  // Private routes - 크루/관리자만 접근 (시스템 계정 차단)
  {
    path: ROUTES.ROOT,
    element: (
      <AuthRoute>
        <Layout />
      </AuthRoute>
    ),
    children: [
      {
        index: true,
        element: <HomeRoute />,
      },
      {
        path: ROUTES.PAY,
        element: <PayPage />,
      },
      {
        path: ROUTES.SCHEDULE,
        element: <SchedulePage />,
      },
      {
        path: ROUTES.MYPAGE,
        element: <MyPage />,
      },
      {
        path: ROUTES.SHOWTIME,
        element: <ShowtimePage />,
      },
      {
        path: ROUTES.CHAT,
        element: <ChatPage />,
      },
      {
        path: `${ROUTES.CHAT}/:roomId`,
        element: <ChatPage />,
      },
      {
        path: ROUTES.APPLY,
        element: <ApplyPage />,
        children: [
          {
            index: true,
            element: <Navigate to="dayoff" replace />,
          },
          { path: 'dayoff', element: <ApplyDayoffTab /> },
          { path: 'shift', element: <ApplyShiftTab /> },
          { path: 'fixed-dayoff', element: <ApplyFixedDayoffTab /> },
        ],
      },
      {
        path: ROUTES.COMMUNITY,
        element: <Communiity />,
        children: [
          {
            index: true,
            element: <Navigate to="community" replace />,
          },
          {
            path: 'community',
            children: [
              { index: true, element: <CommunityPage /> },
              { path: ':id', element: <NoticeDetail /> },
            ],
          },
          {
            path: 'notice',
            children: [
              { index: true, element: <NoticePage /> },
              { path: ':id', element: <NoticeDetail /> },
            ],
          },
          {
            path: 'shift',
            children: [
              { index: true, element: <ShiftPage /> },
              { path: ':id', element: <ShiftDetailPage /> },
            ],
          },
          {
            path: 'dayoff',
            children: [
              { index: true, element: <DayoffPage /> },
              { path: ':id', element: <DayoffDetailPage /> },
            ],
          },
          {
            path: 'manual',
            children: [
              { index: true, element: <ManualPage /> },
              { path: ':id', element: <ManualDetail /> },
            ],
          },
          {
            path: 'freeboard',
            children: [
              { index: true, element: <FreeboardPage /> },
              { path: ':id', element: <FreeBoardDetail /> },
            ],
          },
        ],
      },
    ],
  },
]);
