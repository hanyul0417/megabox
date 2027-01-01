import { addDays, isToday, parseISO, subDays } from 'date-fns';
import { MessageSquare } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { useHandoverAdminsQuery, useHandoversQuery } from '../api/queries';
import { createAuthorColors } from '../model/authorColors';
import { groupByDate, toKey, WEEKDAYS } from '../model/calendar';
import { getConfirmers } from '../model/confirm';

import QueryState from '@/shared/components/ui/QueryState';
import { ADMIN_ROUTES } from '@/shared/constants/routes';
import { useAuthStore } from '@/shared/model/authStore';

const MAX_ROWS = 7;

const formatShortDay = (key: string) => {
  const date = parseISO(key);
  if (isToday(date)) return '오늘';
  return `${date.getMonth() + 1}.${date.getDate()} ${WEEKDAYS[(date.getDay() + 6) % 7]}`;
};

/** 대시보드용 — 최근 일주일과 앞으로 일주일의 인수인계를 한 줄씩 보여준다. 누르면 해당 글로 간다 */
const HandoverSummary = () => {
  const today = new Date();
  const notesQuery = useHandoversQuery(toKey(subDays(today, 6)), toKey(addDays(today, 7)));
  const { data: admins = [] } = useHandoverAdminsQuery();
  const myId = useAuthStore((state) => state.user?.id);
  const getColor = useMemo(() => createAuthorColors(admins), [admins]);

  const notes = [...groupByDate(notesQuery.data ?? [])]
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([, dayNotes]) => dayNotes);

  return (
    <QueryState query={notesQuery}>
      {notes.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          최근 일주일 동안 작성된 인수인계가 없습니다.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {notes.slice(0, MAX_ROWS).map((note) => {
            const isUnread =
              myId !== undefined &&
              getConfirmers(note, admins).some((admin) => admin.id === myId) &&
              !note.read_user_ids.includes(myId);
            return (
              <li key={note.id}>
                <Link
                  to={`${ADMIN_ROUTES.HANDOVER}?day=${note.handover_date}&note=${note.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm transition-colors hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none sm:flex-nowrap sm:px-6"
                >
                  <span className="w-14 shrink-0 text-gray-500 tabular-nums">
                    {formatShortDay(note.handover_date)}
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5 text-gray-700 sm:w-24 sm:shrink-0">
                    <span
                      aria-hidden
                      style={getColor(note.author_id)}
                      className="size-2.5 shrink-0 rounded-full"
                    />
                    <span className="truncate">{note.author_name}</span>
                  </span>
                  <span className="order-last flex w-full min-w-0 items-center gap-2 sm:order-none sm:w-auto sm:flex-1">
                    {note.part && (
                      <span className="shrink-0 rounded-md bg-ice-soft px-1.5 py-0.5 text-[11px] leading-none font-bold text-mega">
                        {note.part}
                      </span>
                    )}
                    {note.is_important && (
                      <span className="shrink-0 rounded-md bg-danger-bg px-1.5 py-0.5 text-[11px] leading-none font-bold text-danger">
                        중요
                      </span>
                    )}
                    <span className="truncate text-gray-900">{note.content}</span>
                  </span>
                  <span className="ml-auto flex shrink-0 items-center gap-3 text-xs">
                    {note.comments.length > 0 && (
                      <span className="flex items-center gap-1 text-gray-500 tabular-nums">
                        <MessageSquare aria-hidden className="size-3.5" />
                        <span className="sr-only">댓글</span>
                        {note.comments.length}
                      </span>
                    )}
                    {isUnread && <span className="font-semibold text-mega-secondary">미확인</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </QueryState>
  );
};

export default HandoverSummary;
