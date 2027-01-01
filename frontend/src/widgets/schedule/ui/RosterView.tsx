import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';

import type { ScheduleResponse, UnavailableTimes, WeekMember } from '@/features/schedule/model/type';

import { formatDate, WEEKDAY_KO } from '@/features/schedule/model/weekUtils';
import { getPositionBadgeStyle, getPositionBgColor } from '@/entities/user/model/position';
import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { getAvatarSrc } from '@/shared/lib/avatar';
import { cn } from '@/shared/lib/utils';

// ─── 데이터 변환 ──────────────────────────────────────────

const POSITION_ORDER: Record<string, number> = {
  관리자: 0,
  리더: 1,
  크루: 2,
  미화: 3,
  시스템: 4,
};

type RosterRow = {
  userId: number;
  userName: string;
  userPosition: string;
  userHireDate: string | null;
  userAvatarUrl: string | undefined;
  schedulesByDate: Record<string, ScheduleResponse[]>;
};

/** 지정한 명단과 근무가 있는 직원을 합쳐 한 줄씩 만든다 */
function buildRosterRows(schedules: ScheduleResponse[], members: WeekMember[]): RosterRow[] {
  const map = new Map<number, RosterRow>();
  for (const s of [...members, ...schedules]) {
    if (!map.has(s.user_id)) {
      map.set(s.user_id, {
        userId: s.user_id,
        userName: s.user_name,
        userPosition: s.user_position,
        userHireDate: s.user_hire_date,
        userAvatarUrl: getAvatarSrc(s.user_profile_image, s.user_gender),
        schedulesByDate: {},
      });
    }
  }
  for (const s of schedules) {
    const row = map.get(s.user_id)!;
    if (!row.schedulesByDate[s.work_date]) {
      row.schedulesByDate[s.work_date] = [];
    }
    row.schedulesByDate[s.work_date].push(s);
  }
  return [...map.values()].sort((a, b) => {
    const posOrder =
      (POSITION_ORDER[a.userPosition] ?? 99) - (POSITION_ORDER[b.userPosition] ?? 99);
    if (posOrder !== 0) return posOrder;
    if (a.userHireDate && b.userHireDate) return a.userHireDate.localeCompare(b.userHireDate);
    if (a.userHireDate) return -1;
    if (b.userHireDate) return 1;
    return a.userName.localeCompare(b.userName, 'ko');
  });
}

function isToday(date: Date): boolean {
  const t = new Date();
  return (
    date.getFullYear() === t.getFullYear() &&
    date.getMonth() === t.getMonth() &&
    date.getDate() === t.getDate()
  );
}

// ─── 셀 컴포넌트 ──────────────────────────────────────────

type ScheduleCellProps = {
  schedules: ScheduleResponse[];
  isAdmin: boolean;
  onEdit: (s: ScheduleResponse) => void;
  onDelete: (id: number) => void;
  onCreate: (userId: number, date: string) => void;
  dateStr: string;
  weekday: number;
  userId: number;
  userName: string;
  approvedDayoffDates: Record<string, string[]>;
  unavailableDaysByUserId: Record<number, number[]>;
  unavailableTimesByUserId: Record<number, UnavailableTimes>;
};

const ScheduleCell = ({
  schedules,
  isAdmin,
  onEdit,
  onDelete,
  onCreate,
  dateStr,
  weekday,
  userId,
  userName,
  approvedDayoffDates,
  unavailableDaysByUserId,
  unavailableTimesByUserId,
}: ScheduleCellProps) => {
  const [deleteTarget, setDeleteTarget] = useState<ScheduleResponse | null>(null);

  // RosterView weekday (0=Mon..6=Sun) → unavailable_times/days key (0=Sun,1=Mon..6=Sat)
  const backendWeekday = weekday === 6 ? 0 : weekday + 1;
  const timesKey = String(backendWeekday);
  const userTimes = unavailableTimesByUserId[userId];
  const dayCfg = userTimes?.[timesKey];

  if (schedules.length === 0) {
    const isDayoff = approvedDayoffDates[dateStr]?.includes(userName);
    const isFixedDayoff =
      unavailableDaysByUserId[userId]?.includes(backendWeekday) || dayCfg?.all_day === true;
    const timeSlots = !dayCfg?.all_day && (dayCfg?.slots?.length ?? 0) > 0 ? dayCfg!.slots : [];

    if (isDayoff) {
      return (
        <div className="flex items-center justify-center min-h-[44px]">
          <span className="text-orange-400 text-xs font-medium">휴무신청</span>
        </div>
      );
    }
    const label = isFixedDayoff ? (
      <span className="text-gray-400 text-xs font-medium">고정휴무</span>
    ) : timeSlots.length > 0 ? (
      timeSlots.map((s, i) => (
        <span key={i} className="text-amber-500 text-[10px] font-medium leading-tight">
          {s.start}~{s.end} 제한
        </span>
      ))
    ) : (
      <span className="text-gray-200 text-xs">—</span>
    );
    const cellCls = 'flex min-h-[44px] w-full flex-col items-center justify-center gap-0.5';
    if (!isAdmin) return <div className={cellCls}>{label}</div>;
    return (
      <button
        type="button"
        aria-label={`${userName} ${dateStr} 스케줄 작성`}
        title="스케줄 작성"
        onClick={() => onCreate(userId, dateStr)}
        className={cn(
          cellCls,
          'group relative rounded-md hover:bg-mega-soft focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
        )}
      >
        <span className="contents group-hover:hidden">{label}</span>
        <Plus className="hidden size-4 text-mega group-hover:block" />
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-1 py-2 px-1">
      {schedules.map((s) => {
        const isOvernight = s.end_time <= s.start_time;
        return (
          <div key={s.id} className="relative group">
            <div
              className={cn(
                'rounded-md px-2 py-1.5 text-xs font-semibold text-center leading-tight tabular-nums',
                getPositionBgColor(s.user_position),
              )}
            >
              {s.start_time.slice(0, 5)}~{s.end_time.slice(0, 5)}
              {isOvernight && (
                <span className="ml-0.5 text-[10px] opacity-80">+1</span>
              )}
            </div>

            {isAdmin && (
              <div className="absolute inset-0 hidden group-hover:flex items-center justify-center gap-1 bg-black/30 rounded-md">
                <button
                  type="button"
                  className="p-1 rounded bg-white/20 hover:bg-white/50 transition-colors"
                  onClick={() => onEdit(s)}
                  aria-label="수정"
                >
                  <Pencil className="size-3 text-white" />
                </button>
                <button
                  type="button"
                  className="p-1 rounded bg-white/20 hover:bg-red-500/80 transition-colors"
                  onClick={() => setDeleteTarget(s)}
                  aria-label="삭제"
                >
                  <Trash2 className="size-3 text-white" />
                </button>
              </div>
            )}
          </div>
        );
      })}

      <ConfirmDialog
        open={!!deleteTarget}
        title="스케줄 삭제"
        description={
          deleteTarget
            ? `${deleteTarget.user_name}님의 ${deleteTarget.work_date} ${deleteTarget.start_time}~${deleteTarget.end_time} 스케줄을 삭제하시겠습니까? 관련된 근무교대 신청도 함께 삭제됩니다.`
            : ''
        }
        confirmLabel="삭제"
        variant="destructive"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// ─── 로스터 뷰 ────────────────────────────────────────────

type RosterViewProps = {
  weekDates: Date[];
  schedules: ScheduleResponse[];
  /** 그 주에 지정한 명단 — 근무가 없어도 줄을 보여준다 (관리자) */
  members?: WeekMember[];
  isLoading: boolean;
  isAdmin: boolean;
  onEditSchedule: (schedule: ScheduleResponse) => void;
  onDeleteSchedule: (id: number) => void;
  /** 직원의 빈 칸을 눌러 작성 */
  onCreateSchedule: (userId: number, date: string) => void;
  onEditMembers: () => void;
  approvedDayoffDates?: Record<string, string[]>;
  unavailableDaysByUserId?: Record<number, number[]>;
  unavailableTimesByUserId?: Record<number, UnavailableTimes>;
};

const RosterView = ({
  weekDates,
  schedules,
  members = [],
  isLoading,
  isAdmin,
  onEditSchedule,
  onDeleteSchedule,
  onCreateSchedule,
  onEditMembers,
  approvedDayoffDates = {},
  unavailableDaysByUserId = {},
  unavailableTimesByUserId = {},
}: RosterViewProps) => {
  const rows = buildRosterRows(schedules, members);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse">
          {/* ── 헤더 ── */}
          <thead>
            <tr className="bg-gray-50/70 border-b border-gray-100">
              {/* 이름 열 헤더 */}
              <th className="sticky left-0 z-10 bg-gray-50/70 border-r border-gray-100 w-[110px] px-2 py-3 text-left">
                <span className="text-[11px] font-semibold text-gray-400">직원</span>
              </th>

              {weekDates.map((date, idx) => {
                const isTodayDate = isToday(date);
                const isSat = idx === 5;
                const isSun = idx === 6;
                return (
                  <th
                    key={formatDate(date)}
                    className={cn(
                      'w-[13%] border-r border-gray-100 last:border-r-0 py-3 text-center',
                      isTodayDate && 'bg-mega-secondary/5',
                    )}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span
                        className={cn(
                          'text-[11px] font-semibold leading-none',
                          isTodayDate
                            ? 'text-mega-secondary'
                            : isSat
                              ? 'text-blue-500'
                              : isSun
                                ? 'text-red-500'
                                : 'text-gray-400',
                        )}
                      >
                        {WEEKDAY_KO[idx]}
                      </span>
                      <div
                        className={cn(
                          'w-7 h-7 flex items-center justify-center rounded-full text-xs font-bold transition-all',
                          isTodayDate
                            ? 'bg-mega-secondary text-white '
                            : isSat
                              ? 'text-blue-600 hover:bg-blue-50'
                              : isSun
                                ? 'text-red-600 hover:bg-red-50'
                                : 'text-gray-700 hover:bg-gray-100',
                        )}
                      >
                        {date.getDate()}
                      </div>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* ── 바디 ── */}
          <tbody>
            {/* 로딩 스켈레톤 */}
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="sticky left-0 bg-white border-r border-gray-100 px-3 py-3">
                    <div className="flex flex-col gap-1">
                      <div className="h-3.5 w-14 bg-gray-200 animate-pulse rounded" />
                      <div className="h-3 w-8 bg-gray-100 animate-pulse rounded-full" />
                    </div>
                  </td>
                  {weekDates.map((d) => (
                    <td key={formatDate(d)} className="border-r border-gray-50 px-1 py-2">
                      {Math.random() > 0.45 && (
                        <div className="h-5 bg-gray-100 animate-pulse rounded mx-1" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}

            {/* 빈 상태 */}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="text-center py-12 text-sm text-gray-500"
                >
                  이번 주 스케줄이 없습니다
                  {isAdmin && (
                    <span className="mt-3 block print:hidden">
                      <Button variant="outline" size="sm" onClick={onEditMembers}>
                        <Users className="size-4" />
                        근무 명단 고르기
                      </Button>
                    </span>
                  )}
                </td>
              </tr>
            )}

            {/* 직원 행 */}
            {!isLoading &&
              rows.map((row) => (
                <tr
                  key={row.userId}
                  className={cn(
                    'border-b border-gray-50 last:border-b-0 hover:bg-gray-50/40 transition-colors',
                    // 출력물에는 근무가 있는 직원만 나온다
                    Object.keys(row.schedulesByDate).length === 0 && 'print:hidden',
                  )}
                >
                  {/* 이름 셀 - sticky */}
                  <td className="sticky left-0 bg-white border-r border-gray-100 px-2 py-2 z-10">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={cn(
                          'text-[9px] px-1.5 py-0.5 rounded-full border font-medium whitespace-nowrap shrink-0',
                          getPositionBadgeStyle(row.userPosition),
                        )}
                      >
                        {row.userPosition}
                      </span>
                      {/* 프로필 아이콘 — 행 높이를 키우지 않도록 배지와 동일한 높이(16px) */}
                      <span className="flex items-center justify-center size-4 rounded-full bg-mega-secondary/10 shrink-0 overflow-hidden">
                        {row.userAvatarUrl ? (
                          <img
                            src={row.userAvatarUrl}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : (
                          <span className="text-[8px] font-bold text-mega-secondary leading-none">
                            {row.userName.charAt(0)}
                          </span>
                        )}
                      </span>
                      <span className="text-[12px] font-semibold text-gray-800 truncate">
                        {row.userName}
                      </span>
                    </div>
                  </td>

                  {/* 요일 셀 */}
                  {weekDates.map((date, idx) => {
                    const key = formatDate(date);
                    const daySchedules = row.schedulesByDate[key] ?? [];
                    const isTodayDate = isToday(date);
                    const isSat = idx === 5;
                    const isSun = idx === 6;
                    return (
                      <td
                        key={key}
                        className={cn(
                          'border-r border-gray-50 last:border-r-0 px-1 align-top',
                          isTodayDate && 'bg-mega-secondary/[0.03]',
                          isSat && !isTodayDate && 'bg-blue-50/20',
                          isSun && !isTodayDate && 'bg-red-50/20',
                        )}
                      >
                        <ScheduleCell
                          schedules={daySchedules}
                          isAdmin={isAdmin}
                          onEdit={onEditSchedule}
                          onDelete={onDeleteSchedule}
                          onCreate={onCreateSchedule}
                          dateStr={key}
                          weekday={idx}
                          userId={row.userId}
                          userName={row.userName}
                          approvedDayoffDates={approvedDayoffDates}
                          unavailableDaysByUserId={unavailableDaysByUserId}
                          unavailableTimesByUserId={unavailableTimesByUserId}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RosterView;
