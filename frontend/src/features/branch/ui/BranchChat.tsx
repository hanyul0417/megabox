import { MessagesSquare, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { useBranchRoomsQuery } from '../api/queries';
import { LOBBY } from '../model/useThread';

import { BranchRoomAvatar } from './BranchAvatar';
import ChatRoomView from './ChatRoomView';
import NewChatDialog from './NewChatDialog';

import type { BranchRoomDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import QueryState from '@/shared/components/ui/QueryState';
import { formatRoomTime } from '@/shared/lib/chatFormat';
import { cn } from '@/shared/lib/utils';
import { useBodyScrollLock, useMediaQuery, useVisualViewport } from '@/shared/lib/viewport';

interface RoomRowProps {
  room: BranchRoomDTO;
  active: boolean;
  onClick: () => void;
}

const RoomRow = ({ room, active, onClick }: RoomRowProps) => {
  const { person, unread } = room;
  const preview = room.last_content
    ? person
      ? room.last_content
      : `${room.last_sender}: ${room.last_content}`
    : '대화를 시작해보세요.';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'flex w-full cursor-pointer items-center gap-3 border-l-4 px-4 py-3 text-left transition-colors focus-visible:bg-gray-50 focus-visible:outline-none',
        active ? 'border-l-mega bg-mega-soft' : 'border-l-transparent hover:bg-gray-50',
      )}
    >
      <BranchRoomAvatar person={person} className="size-11" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span
            className={cn('truncate text-sm text-gray-900', unread ? 'font-bold' : 'font-semibold')}
          >
            {person?.name ?? '전체 채팅'}
          </span>
          {person && <span className="shrink-0 text-xs text-gray-500">{person.branch}</span>}
          <span className="ml-auto shrink-0 pl-2 text-xs text-gray-400 tabular-nums">
            {formatRoomTime(room.last_at)}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <span className="line-clamp-1 flex-1 text-xs break-all text-gray-500">{preview}</span>
          {unread > 0 && (
            <span
              aria-label={`읽지 않은 메시지 ${unread}개`}
              className="h-[18px] min-w-[18px] shrink-0 rounded-full bg-red-500 px-1 text-center text-[10px] leading-[18px] font-bold text-white tabular-nums"
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
      </span>
    </button>
  );
};

/**
 * 지점 채팅. 커뮤니티 채팅처럼 넓은 화면은 목록과 대화를 나란히, 휴대폰은 대화를 전체 화면으로 보여준다.
 * 알림에서 바로 열 수 있도록 보고 있는 방을 주소(?room=)에 둔다. 0 은 전체 채팅, 나머지는 1:1 채팅방
 */
const BranchChat = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [isCreating, setIsCreating] = useState(false);
  const roomsQuery = useBranchRoomsQuery();
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const param = searchParams.get('room');
  // 넓은 화면에서는 처음에 전체 채팅을 연다
  const threadId = param === null ? (isDesktop ? LOBBY : null) : 0 - Number(param);
  const rooms = roomsQuery.data ?? [];
  const room = rooms.find(({ thread_id }) => thread_id === threadId);

  const isFullScreen = !isDesktop && !!room;
  const viewport = useVisualViewport(isFullScreen);
  useBodyScrollLock(isFullScreen);

  const open = (id: number) => setSearchParams({ room: String(Math.abs(id)) });

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white lg:grid lg:h-[calc(100dvh-12rem)] lg:min-h-[480px] lg:grid-cols-[320px_1fr]">
        <section
          aria-label="채팅방"
          className="flex min-h-0 flex-col lg:border-r lg:border-gray-100"
        >
          <div className="border-b border-gray-100 p-3">
            <Button className="w-full" onClick={() => setIsCreating(true)}>
              <Plus className="size-4" />
              1:1 채팅
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <QueryState query={roomsQuery}>
              <ul className="divide-y divide-gray-100">
                {rooms.map((item) => (
                  <li key={item.thread_id}>
                    <RoomRow
                      room={item}
                      active={item.thread_id === threadId}
                      onClick={() => open(item.thread_id)}
                    />
                  </li>
                ))}
              </ul>
            </QueryState>
          </div>
        </section>

        {room ? (
          <div
            className={cn(isDesktop ? 'min-h-0 min-w-0' : 'fixed inset-x-0 top-0 z-40 h-dvh')}
            style={
              isFullScreen && viewport
                ? { height: viewport.height, transform: `translateY(${viewport.top}px)` }
                : undefined
            }
          >
            <ChatRoomView
              key={room.thread_id}
              room={room}
              onBack={isDesktop ? undefined : () => setSearchParams({})}
            />
          </div>
        ) : (
          <div className="hidden flex-col items-center justify-center gap-3 bg-app-bg text-sm text-gray-500 lg:flex">
            <MessagesSquare aria-hidden className="size-8 text-gray-300" />
            대화를 선택하세요.
          </div>
        )}
      </div>

      {isCreating && (
        <NewChatDialog
          onClose={() => setIsCreating(false)}
          onOpened={(id) => {
            setIsCreating(false);
            open(id);
          }}
        />
      )}
    </>
  );
};

export default BranchChat;
