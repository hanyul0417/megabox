import { useQueries, useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import React from 'react';
import { Link } from 'react-router';

import type { PostDTO } from '@/entities/post/api/dto';
import type { HomeScheduleItem } from '@/features/home/ui/ScheduleListItem';
import type { WeekScheduleResponse } from '@/features/schedule';

import { payQueries } from '@/entities/pay/api/queries';
import { normalizePayOverview } from '@/entities/pay/model/payOverview';
import { postQueries } from '@/entities/post/api/queries';
import { useUserQuery } from '@/entities/user/api/queries';
import { hasAdminAccess } from '@/entities/user/model/role';
import { UserCalendar, WeekStrip } from '@/features/home';
import { getISOWeek, useWeekScheduleQuery } from '@/features/schedule';
import { getWeekSchedule } from '@/features/schedule/api/service';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { ROUTES } from '@/shared/constants/routes';
import { formatDate, getPayDateForMonth } from '@/shared/lib/date';

// ── 유틸 ──────────────────────────────────────────────────────────────────

/**
 * 특정 년/월에 속하는 ISO 주차 목록을 반환한다.
 * 예) 2026-03 → [{year:2026, week:9}, {year:2026, week:10}, ...]
 */
function getWeeksInMonth(year: number, month: number): Array<{ year: number; week: number }> {
  const seen = new Set<string>();
  const result: Array<{ year: number; week: number }> = [];
  const daysInMonth = new Date(year, month, 0).getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month - 1, day);
    const { year: isoYear, week } = getISOWeek(d);
    const key = `${isoYear}-${week}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ year: isoYear, week });
    }
  }
  return result;
}

// ── 서브 컴포넌트 ─────────────────────────────────────────────────────────

/** 섹션 헤더 */
function SectionHeader({
  title,
  to,
  linkLabel,
}: {
  title: string;
  to?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      {to && (
        <Link
          to={to}
          className="-mr-2 flex items-center gap-0.5 rounded-lg py-1.5 pr-1 pl-2 text-sm text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
        >
          {linkLabel}
          <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

const CATEGORY_TEXT: Record<string, string> = {
  공지: 'text-red-600',
  근무교대: 'text-green-600',
  휴무신청: 'text-sky-700',
};

/** 최근 게시물 한 줄 */
function PostItem({ post }: { post: PostDTO }) {
  return (
    <li className="flex min-w-0 items-baseline gap-4 py-3.5">
      <span
        className={`w-16 shrink-0 text-[13px] font-semibold ${CATEGORY_TEXT[post.category] ?? 'text-gray-500'}`}
      >
        {post.category === '자유게시판' ? '자유' : post.category}
      </span>
      <span className="min-w-0 flex-1 truncate text-[15px] text-gray-800">{post.title}</span>
      <span className="hidden shrink-0 text-[13px] text-gray-400 tabular-nums sm:inline">
        {formatDate(post.created_at)}
      </span>
    </li>
  );
}

/** 급여 내역 한 줄 */
function PayRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="text-[15px] font-semibold whitespace-nowrap text-gray-900 tabular-nums">
        {value}
      </dd>
    </div>
  );
}

/** 이번 주 근무 중 아직 끝나지 않은 가장 가까운 근무 */
function findNextShift(schedules: HomeScheduleItem[], now: Date): HomeScheduleItem | undefined {
  return schedules.find((s) => {
    const end = new Date(`${s.work_date}T00:00:00`);
    const [endHour, endMinute] = s.end_time.split(':').map(Number);
    end.setHours(endHour, endMinute);
    // 종료가 시작보다 이르면 자정을 넘기는 근무
    if (s.end_time <= s.start_time) end.setDate(end.getDate() + 1);
    return end > now;
  });
}

function formatShiftDay(workDate: string, now: Date): string {
  const date = new Date(`${workDate}T00:00:00`);
  const diff = Math.round(
    (date.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      86_400_000,
  );
  if (diff === 0) return '오늘';
  if (diff === 1) return '내일';
  return date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
}

// ── 메인 컴포넌트 ─────────────────────────────────────────────────────────

const HomePage = () => {
  const { data: user } = useUserQuery();
  // 관리자는 본인 급여가 없으므로 급여·근무 카드를 숨긴다
  const showMyPay = !!user && !hasAdminAccess(user.position);

  // 탭을 오래 열어둬도 지난주로 고정되지 않도록 렌더 시점 기준으로 계산
  const today = new Date();
  const todayLabel = today.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  // 급여 데이터
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const nextPayDate = getPayDateForMonth(year, month);
  const { data: payData = normalizePayOverview() } = useQuery({
    ...payQueries.payOverview(year, month),
    select: normalizePayOverview,
  });

  // 이번 주 스케줄 (ScheduleList용)
  const { year: isoYear, week } = getISOWeek(today);
  const { data: weekData, isLoading: scheduleLoading } = useWeekScheduleQuery(isoYear, week);
  const allSchedules = weekData?.schedules ?? [];
  const mySchedules: HomeScheduleItem[] = allSchedules
    .filter((s) => s.user_id === user?.id)
    .sort(
      (a, b) => a.work_date.localeCompare(b.work_date) || a.start_time.localeCompare(b.start_time),
    )
    .map((s) => ({
      id: s.id,
      position: s.user_position,
      work_date: s.work_date,
      start_time: s.start_time,
      end_time: s.end_time,
    }));

  // 이번 달 전체 스케줄 (UserCalendar용)
  const weeksInMonth = React.useMemo(() => getWeeksInMonth(year, month), [year, month]);

  const monthWeekResults = useQueries({
    queries: weeksInMonth.map(({ year: wYear, week: wWeek }) => ({
      queryKey: QUERY_KEYS.schedule.week(wYear, wWeek),
      queryFn: (): Promise<WeekScheduleResponse> => getWeekSchedule(wYear, wWeek),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const isMonthLoading = monthWeekResults.some((r) => r.isLoading);

  // 내 월별 스케줄 Map: 'YYYY-MM-DD' → HomeScheduleItem[]
  const myMonthScheduleMap = React.useMemo<Map<string, HomeScheduleItem[]>>(() => {
    const map = new Map<string, HomeScheduleItem[]>();
    if (!user) return map;

    for (const result of monthWeekResults) {
      const schedules = result.data?.schedules ?? [];
      for (const s of schedules) {
        if (s.user_id !== user.id) continue;

        // work_date가 현재 월에 속하는지 확인
        const [sYear, sMonth] = s.work_date.split('-').map(Number);
        if (sYear !== year || sMonth !== month) continue;

        const existing = map.get(s.work_date) ?? [];
        existing.push({
          id: s.id,
          position: s.user_position,
          work_date: s.work_date,
          start_time: s.start_time,
          end_time: s.end_time,
        });
        map.set(s.work_date, existing);
      }
    }
    return map;
  }, [monthWeekResults, user, year, month]);

  // 커뮤니티 데이터
  const { data: posts = { items: [] } } = useQuery(postQueries.allPosts());
  const recentPosts = posts.items.slice(0, 5);
  const greeting = () => {
    const h = today.getHours();
    if (h < 6) return '야간 근무 수고하세요';
    if (h < 12) return '좋은 아침이에요';
    if (h < 18) return '좋은 오후예요';
    return '수고하셨어요';
  };

  const nextShift = findNextShift(mySchedules, today);

  return (
    <div className="flex flex-col gap-8 sm:gap-10">
      <header>
        <h1 className="text-[26px] leading-tight font-bold text-gray-900 sm:text-[34px]">
          {user?.name ? `${user.name}님, ` : ''}
          {greeting()}
        </h1>
        <p className="mt-2 text-[15px] text-gray-500">{todayLabel}</p>
      </header>

      {/* ── 이번 주 근무 ── */}
      <section className="grid gap-6 rounded-3xl bg-mega-light p-5 sm:p-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-12">
        <div>
          <h2 className="text-[15px] font-semibold text-mega">다음 근무</h2>
          {scheduleLoading ? (
            <div className="mt-3 h-16 w-48 animate-pulse rounded-lg bg-white/60" />
          ) : nextShift ? (
            <>
              <p className="mt-2 text-lg font-semibold text-gray-800">
                {formatShiftDay(nextShift.work_date, today)}
              </p>
              <p className="text-[32px] leading-tight font-bold tracking-tight whitespace-nowrap text-gray-900 tabular-nums sm:text-[40px]">
                {nextShift.start_time.slice(0, 5)} – {nextShift.end_time.slice(0, 5)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xl leading-snug font-bold text-gray-900 sm:text-2xl">
              이번 주 남은 근무가 없습니다
            </p>
          )}
          <Link
            to={ROUTES.SCHEDULE}
            className="mt-4 -ml-1 inline-flex items-center gap-0.5 rounded-lg px-1 py-1 text-[15px] font-semibold text-mega hover:underline"
          >
            근무표 보기
            <ChevronRight className="size-4" />
          </Link>
        </div>
        <WeekStrip schedules={mySchedules} today={today} isLoading={scheduleLoading} />
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-8 sm:gap-10">
          {/* ── 최근 게시물 ── */}
          <section>
            <SectionHeader title="최근 게시물" to={ROUTES.COMMUNITY} linkLabel="게시판" />
            {recentPosts.length > 0 ? (
              <ul className="divide-y divide-gray-200 border-y border-gray-200">
                {recentPosts.map((post) => (
                  <PostItem key={post.id} post={post} />
                ))}
              </ul>
            ) : (
              <p className="border-y border-gray-200 py-10 text-center text-sm text-gray-500">
                작성된 게시물이 없습니다.
              </p>
            )}
          </section>

          {/* ── 급여 ── */}
          {showMyPay && (
            <section>
              <SectionHeader title={`${month}월 급여`} to={ROUTES.PAY} linkLabel="급여명세" />
              <div className="grid gap-5 rounded-2xl border border-gray-200 bg-white p-5 sm:grid-cols-2 sm:gap-10 sm:p-7">
                <div>
                  <p className="text-sm text-gray-500">실수령액</p>
                  <p className="mt-1 text-[28px] leading-tight font-bold tracking-tight whitespace-nowrap text-gray-900 tabular-nums sm:text-[32px]">
                    {payData.net_pay.toLocaleString()}
                    <span className="ml-0.5 text-xl font-semibold">원</span>
                  </p>
                  <p className="mt-2 text-sm text-gray-500 tabular-nums">지급 예정 {nextPayDate}</p>
                </div>
                <dl className="divide-y divide-gray-100">
                  <PayRow label="총 급여" value={`${payData.gross_pay.toLocaleString()}원`} />
                  <PayRow label="공제" value={`${payData.total_deduction.toLocaleString()}원`} />
                  <PayRow
                    label="근무"
                    value={`${payData.total_work_days}일 · ${payData.total_work_hours}시간`}
                  />
                </dl>
              </div>
            </section>
          )}
        </div>

        {/* ── 근무 달력 ── */}
        <section className="min-w-0 self-start rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
          <h2 className="sr-only">근무 달력</h2>
          <UserCalendar scheduleMap={myMonthScheduleMap} isLoading={isMonthLoading} />
        </section>
      </div>
    </div>
  );
};

export default HomePage;
