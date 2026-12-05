import { Calendar } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { useHolidaysQuery } from '@/features/admin/api/queries';
import {
  DayoffCalendar,
  DayoffModal,
  useAdminDayOffsQuery,
  useCreateDayOffMutation,
  useDayOffCalendarQuery,
  useMyDayOffsQuery,
} from '@/features/schedule';
import type { DayOffCreateDTO } from '@/features/schedule/api/dto';
import { useUserQuery } from '@/entities/user/api/queries';
import { cn } from '@/shared/lib/utils';

const STATUS_MAP = {
  PENDING: { label: '검토중', class: 'bg-amber-100 text-amber-700' },
  APPROVED: { label: '승인', class: 'bg-emerald-100 text-emerald-700' },
  REJECTED: { label: '반려', class: 'bg-red-100 text-red-700' },
} as const;

export default function ApplyDayoffTab() {
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const { data: user } = useUserQuery();
  const isAdmin = user?.is_admin ?? false;

  const { data: myDayoffs = [], isLoading: myLoading } = useMyDayOffsQuery();
  const { data: adminDayoffs = [], isLoading: adminLoading } = useAdminDayOffsQuery();

  const dayoffs = isAdmin ? adminDayoffs : myDayoffs;
  const isLoading = isAdmin ? adminLoading : myLoading;

  const { data: calendarData = {} } = useDayOffCalendarQuery(calYear, calMonth);
  const { data: holidayList = [] } = useHolidaysQuery(calYear);
  const { mutate: createDayOff, isPending } = useCreateDayOffMutation();

  const holidayMap = useMemo(
    () => Object.fromEntries(holidayList.map((h) => [h.date, h.label])),
    [holidayList],
  );

  const handleDateClick = (dateStr: string) => {
    const alreadyApplied = myDayoffs
      .filter((d) => d.status !== 'REJECTED')
      .some((d) => d.request_date === dateStr);

    if (alreadyApplied) {
      toast.info('이미 신청한 날짜입니다.');
      return;
    }

    setSelectedDate(dateStr);
    setModalOpen(true);
  };

  const handleMonthChange = (year: number, month: number) => {
    setCalYear(year);
    setCalMonth(month);
  };

  const handleSubmit = (data: DayOffCreateDTO) => {
    createDayOff(data, { onSuccess: () => setModalOpen(false) });
  };

  return (
    <div className="space-y-4">
      {/* 캘린더 — 직원: 날짜 클릭으로 신청 / 관리자: 전체 휴무 현황 조회 전용 */}
      <DayoffCalendar
        year={calYear}
        month={calMonth}
        onMonthChange={handleMonthChange}
        calendarData={calendarData}
        myDayoffs={isAdmin ? [] : myDayoffs}
        holidays={holidayMap}
        onDateClick={isAdmin ? undefined : handleDateClick}
      />

      {/* 신청 내역 */}
      <div>
        <p className="text-sm font-semibold text-gray-600 mb-3">
          {isAdmin ? '전체 신청 내역' : '내 신청 내역'}
          <span className="ml-1.5 text-xs font-normal text-gray-400">({dayoffs.length}건)</span>
        </p>

        {isLoading && (
          <div className="text-center py-8 text-gray-400 text-sm">불러오는 중...</div>
        )}

        {!isLoading && dayoffs.length === 0 && (
          <div className="text-center py-10 text-gray-400">
            <Calendar className="size-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">신청 내역이 없습니다.</p>
            {!isAdmin && <p className="text-xs mt-1 text-gray-400">달력에서 날짜를 눌러 신청하세요.</p>}
          </div>
        )}

        <div className="space-y-3">
          {dayoffs.map((dayoff) => {
            const status = STATUS_MAP[dayoff.status] ?? STATUS_MAP.PENDING;
            const d = new Date(dayoff.request_date + 'T00:00:00');
            const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
            const dayLabel = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일(${dayNames[d.getDay()]})`;

            return (
              <div
                key={dayoff.id}
                className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    {isAdmin && (
                      <p className="text-xs font-semibold text-navy-700">{dayoff.user_name}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-800 text-sm">{dayLabel}</span>
                      {dayoff.is_weekend_or_holiday && (
                        <span className="text-xs text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded-md">
                          주말/공휴일
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 line-clamp-1">{dayoff.reason}</p>
                    {dayoff.status === 'REJECTED' && dayoff.reject_reason && (
                      <p className="text-xs text-red-500">반려 사유: {dayoff.reject_reason}</p>
                    )}
                    <p className="text-[11px] text-gray-400">
                      신청일: {new Date(dayoff.created_at).toLocaleDateString('ko-KR')}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full',
                      status.class,
                    )}
                  >
                    {status.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!isAdmin && (
        <DayoffModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmit}
          isPending={isPending}
          initialDate={selectedDate}
        />
      )}
    </div>
  );
}
