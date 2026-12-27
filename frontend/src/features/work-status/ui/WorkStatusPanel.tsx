import { Check, LogOut } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import { useTodayWorkRecordQuery, useWorkStatusActionMutation } from '../api/queries';
import { useNow } from '../model/useNow';

import { WorkStatusButtons } from './WorkStatusButtons';
import { WorkStatusHistory } from './WorkStatusHistory';
import { WorkStatusUserSelect } from './WorkStatusUserSelect';

import type {
  WorkAction,
  WorkCurrentStatus,
  WorkStatusEmployee,
} from '@/entities/work-status/api/dto';

import { STATUS_COLORS, STATUS_LABELS, deriveCurrentStatus } from '@/entities/work-status/api/dto';
import {
  useActiveKioskNoticesQuery,
  useChecklistTodayQuery,
  useToggleChecklistMutation,
} from '@/features/admin/api/queries';
// eslint-disable-next-line fsd-import/layer-imports
import LogoutBtn from '@/features/login/ui/LogoutBtn';
import { getAvatarSrc } from '@/shared/lib/avatar';
import { formatCurrentDateTime } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';

// ── 직급 뱃지 ─────────────────────────────────────────────────────────────
const POSITION_LABEL: Record<string, string> = {
  CREW: '크루',
  LEADER: '리더',
  CLEANING: '미화',
  크루: '크루',
  리더: '리더',
  미화: '미화',
};

// ── 섹션 헤더 ─────────────────────────────────────────────────────────────
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-bold text-gray-900">{children}</h2>;
}

// ── 키오스크 체크리스트 ────────────────────────────────────────────────────
function KioskChecklist() {
  const { data: items = [], isLoading } = useChecklistTodayQuery();
  const toggleMutation = useToggleChecklistMutation();

  const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];
  const todayLabel = DAY_NAMES[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];

  const checkedCount = items.filter((i) => i.is_checked).length;

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <SectionTitle>오늘의 체크리스트</SectionTitle>
        {items.length > 0 && (
          <span className="shrink-0 text-sm text-gray-500 tabular-nums">
            {items.length}개 중 {checkedCount}개 완료
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="mt-4 animate-pulse space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-11 rounded-lg bg-gray-100" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 text-[15px] text-gray-500">
          {todayLabel}요일에는 확인할 항목이 없습니다.
        </p>
      ) : (
        <>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-leaf-accent transition-[width] duration-300"
              style={{ width: `${(checkedCount / items.length) * 100}%` }}
            />
          </div>
          <ul className="mt-2 divide-y divide-gray-100">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={item.is_checked}
                  onClick={() => toggleMutation.mutate(item.id)}
                  disabled={toggleMutation.isPending}
                  className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer touch-manipulation items-center gap-3 rounded-lg px-2 py-3.5 text-left transition-colors select-none hover:bg-gray-50 active:bg-gray-100"
                >
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                      item.is_checked
                        ? 'border-green-600 bg-green-600 text-white'
                        : 'border-gray-300 bg-white',
                    )}
                  >
                    {item.is_checked && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  <span
                    className={cn(
                      'text-[15px] leading-snug',
                      item.is_checked ? 'text-gray-400 line-through' : 'text-gray-900',
                    )}
                  >
                    {item.content}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

// ── 공지사항 섹션 ─────────────────────────────────────────────────────────
function NoticeSection() {
  const { data: notices = [] } = useActiveKioskNoticesQuery();

  if (notices.length === 0) return null;

  return (
    <section className="shrink-0 rounded-2xl bg-warning-bg p-5 sm:p-6">
      <SectionTitle>공지사항</SectionTitle>
      <ul className="mt-2 space-y-2">
        {notices.map((notice) => (
          <li key={notice.id} className="text-[15px] leading-relaxed text-gray-800">
            {notice.content}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── 메인 패널 ─────────────────────────────────────────────────────────────
export function WorkStatusPanel() {
  const [selectedEmployee, setSelectedEmployee] = useState<WorkStatusEmployee | null>(null);
  const [submittingAction, setSubmittingAction] = useState<WorkAction | null>(null);

  const now = useNow();
  const { time, date, dayOfWeek } = formatCurrentDateTime(now);

  const { data: todayRecord, isLoading: isRecordLoading } = useTodayWorkRecordQuery(
    selectedEmployee?.id ?? null,
  );

  const currentStatus: WorkCurrentStatus = deriveCurrentStatus(todayRecord);
  const statusMeta = STATUS_COLORS[currentStatus];
  const selectedAvatarUrl = selectedEmployee
    ? getAvatarSrc(selectedEmployee.profile_image, selectedEmployee.gender)
    : undefined;

  const { mutate: doAction, isPending: isSubmitting } = useWorkStatusActionMutation();

  const handleAction = useCallback(
    (action: WorkAction) => {
      if (!selectedEmployee) return;
      setSubmittingAction(action);
      doAction(
        { action, userId: selectedEmployee.id },
        {
          onSuccess: () => {
            const LABELS: Record<WorkAction, string> = {
              CHECK_IN: '출근',
              BREAK_START: '휴식',
              BREAK_END: '복귀',
              CHECK_OUT: '퇴근',
            };
            toast.success(`${selectedEmployee.name}님 ${LABELS[action]} 처리되었습니다.`);
          },
          onSettled: () => setSubmittingAction(null),
        },
      );
    },
    [selectedEmployee, doAction],
  );

  const handleSelectEmployee = useCallback((emp: WorkStatusEmployee) => {
    setSelectedEmployee(emp);
    setSubmittingAction(null);
  }, []);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-app-bg">
      {/* ── 헤더 ── */}
      <header className="shrink-0 bg-mega-light">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-col gap-x-5 sm:flex-row sm:items-baseline">
            <span className="text-5xl leading-none font-bold tracking-tight text-gray-900 tabular-nums sm:text-6xl">
              {time}
            </span>
            <span className="mt-2 text-sm text-gray-600 sm:mt-0 sm:text-lg">
              {date} {dayOfWeek}
            </span>
          </div>
          <LogoutBtn
            variant="ghost"
            className="gap-1.5 text-gray-600 hover:bg-white/70 hover:text-gray-900"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">로그아웃</span>
          </LogoutBtn>
        </div>
      </header>

      {/* 모바일·태블릿: 화면 전체 스크롤 / 데스크탑: 좌우 각각 스크롤 */}
      <div className="min-h-0 w-full flex-1 overflow-y-auto overscroll-contain lg:overflow-hidden">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-5 sm:px-6 sm:py-6 lg:h-full lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          {/* ── 근태 ── */}
          <main className="flex min-h-0 flex-col gap-6 rounded-2xl border border-gray-200 bg-white p-5 sm:p-7 lg:max-h-full lg:overflow-y-auto">
            <WorkStatusUserSelect selected={selectedEmployee} onSelect={handleSelectEmployee} />

            <div
              className={cn(
                'grid gap-6',
                selectedEmployee &&
                  'md:grid-cols-[minmax(0,220px)_minmax(0,1fr)] md:items-center md:gap-8',
              )}
            >
              {/* 선택 직원 — 큰 사진 + 아래 이름 */}
              {selectedEmployee && (
                <div className="flex flex-col items-center text-center">
                  <div className="flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-full bg-mega-light xl:size-40">
                    {selectedAvatarUrl ? (
                      <img
                        key={selectedEmployee.id}
                        src={selectedAvatarUrl}
                        alt={selectedEmployee.name}
                        className="size-full animate-in object-cover duration-200 fade-in"
                      />
                    ) : (
                      <span className="text-5xl font-bold text-mega">
                        {selectedEmployee.name.charAt(0)}
                      </span>
                    )}
                  </div>
                  <p className="mt-4 text-3xl leading-tight font-bold break-keep text-gray-900">
                    {selectedEmployee.name}
                  </p>
                  <p className="mt-2 flex items-center justify-center gap-2 text-[15px] text-gray-500">
                    {POSITION_LABEL[selectedEmployee.position] ?? selectedEmployee.position}
                    <span
                      className={cn(
                        'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold',
                        statusMeta.bg,
                        statusMeta.text,
                      )}
                    >
                      <span className={cn('size-2 shrink-0 rounded-full', statusMeta.dot)} />
                      {STATUS_LABELS[currentStatus]}
                    </span>
                  </p>
                </div>
              )}

              <WorkStatusButtons
                currentStatus={currentStatus}
                isDisabled={!selectedEmployee}
                isSubmitting={isSubmitting}
                submittingAction={submittingAction}
                record={todayRecord ?? null}
                onAction={handleAction}
              />
            </div>

            {/* 오늘 기록 — 직원 선택 시만 */}
            {selectedEmployee ? (
              <WorkStatusHistory record={todayRecord} isLoading={isRecordLoading} />
            ) : (
              <p className="text-center text-[15px] text-gray-500">
                위에서 이름을 고르면 출근과 퇴근을 기록할 수 있습니다.
              </p>
            )}
          </main>

          {/* ── 공지 + 체크리스트 ── */}
          <aside className="flex min-h-0 flex-col gap-5 lg:max-h-full">
            <NoticeSection />
            <section className="min-h-0 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
              <KioskChecklist />
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
