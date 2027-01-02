import { ChevronLeft } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import { useDeleteMessageMutation } from '../api/queries';
import { toChatRows } from '../model/rows';
import { useThread } from '../model/useThread';

import { BranchAvatar, BranchRoomAvatar } from './BranchAvatar';
import FileView from './FileView';
import MessageInput from './MessageInput';

import type { BranchMessageDTO, BranchRoomDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';
import { formatClock, formatDateDivider, splitLinks } from '@/shared/lib/chatFormat';
import { cn } from '@/shared/lib/utils';

interface BubbleProps {
  message: BranchMessageDTO;
  isFirst: boolean;
  /** 1:1 상대가 아직 읽지 않았는지 */
  isUnread: boolean;
  onDelete: () => void;
}

const Bubble = ({ message, isFirst, isUnread, onDelete }: BubbleProps) => {
  const { is_mine: isMine, file } = message;
  return (
    <li
      className={cn(
        'group flex gap-2 px-3 sm:px-5',
        isMine && 'flex-row-reverse',
        isFirst ? 'mt-3' : 'mt-1',
      )}
    >
      {!isMine && (
        <span className="w-9 shrink-0">
          {isFirst && (
            <BranchAvatar
              person={{
                name: message.sender_name,
                gender: message.sender_gender,
                photo: message.sender_photo,
              }}
              className="size-9"
            />
          )}
        </span>
      )}
      <div
        className={cn('flex max-w-[78%] min-w-0 flex-col sm:max-w-[65%]', isMine && 'items-end')}
      >
        {isFirst && (
          <span className="mb-1 px-0.5 text-xs font-medium text-gray-600">
            {message.branch} · {message.sender_name}
          </span>
        )}
        <div className={cn('flex max-w-full items-end gap-1.5', isMine && 'flex-row-reverse')}>
          {file ? (
            <FileView file={file} />
          ) : (
            <p
              className={cn(
                'break-anywhere min-w-0 rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap',
                message.is_deleted
                  ? 'border border-gray-200 bg-white text-gray-400 italic'
                  : isMine
                    ? 'bg-mega text-white'
                    : 'border border-gray-200 bg-white text-gray-800 shadow-xs',
                isFirst && (isMine ? 'rounded-tr-sm' : 'rounded-tl-sm'),
              )}
            >
              {message.is_deleted
                ? '삭제된 메시지입니다.'
                : splitLinks(message.content).map(({ text, href }, index) =>
                    href ? (
                      <a
                        key={index}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2"
                      >
                        {text}
                      </a>
                    ) : (
                      text
                    ),
                  )}
            </p>
          )}
          <span
            className={cn(
              'flex shrink-0 flex-col gap-1 pb-0.5 text-[10px] leading-none text-gray-400 tabular-nums',
              isMine && 'items-end',
            )}
          >
            {isMine && !message.is_deleted && (
              <button
                type="button"
                onClick={onDelete}
                className="cursor-pointer rounded text-[11px] hover:text-gray-900 hover:underline focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
              >
                삭제
              </button>
            )}
            {isUnread && (
              <span aria-label="읽지 않음" className="font-semibold text-warning">
                1
              </span>
            )}
            {formatClock(message.created_at)}
          </span>
        </div>
      </div>
    </li>
  );
};

interface ChatRoomViewProps {
  room: BranchRoomDTO;
  /** 휴대폰에서 목록으로 돌아가는 버튼. 없으면 표시하지 않는다 */
  onBack?: () => void;
}

/** 대화 화면. 방이 바뀌면 새로 마운트해서 사용한다 */
const ChatRoomView = ({ room, onBack }: ChatRoomViewProps) => {
  const { query, messages, lastId, loadOlder } = useThread(room.thread_id);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const deleteMutation = useDeleteMessageMutation(room.thread_id);
  const listRef = useRef<HTMLDivElement>(null);
  /** 위로 올려 지난 내용을 보고 있으면 새 메시지가 와도 내리지 않는다 */
  const atBottom = useRef(true);
  /** 이전 메시지를 불러오기 전, 아래에서부터의 위치 */
  const anchor = useRef<number | null>(null);

  const firstId = messages[0]?.id ?? 0;
  const lastIsMine = messages.at(-1)?.is_mine ?? false;
  const otherReadId = query.data?.other_read_id ?? null;
  const { person } = room;

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || anchor.current === null) return;
    list.scrollTop = list.scrollHeight - anchor.current;
    anchor.current = null;
  }, [firstId]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && (atBottom.current || lastIsMine)) list.scrollTop = list.scrollHeight;
  }, [lastId, lastIsMine]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-app-bg">
      <header className="flex shrink-0 items-center gap-3 border-b border-gray-100 bg-white px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 lg:pt-2.5">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="목록으로"
            onClick={onBack}
            className="-ml-2"
          >
            <ChevronLeft className="size-6" />
          </Button>
        )}
        <BranchRoomAvatar person={person} className="size-10" />
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-gray-900">
            {person?.name ?? '전체 채팅'}
          </h2>
          <p className="text-xs text-gray-500">
            {person ? `${person.branch} 관리자` : '두 지점 관리자 모두'}
          </p>
        </div>
      </header>

      <div
        ref={listRef}
        onScroll={({ currentTarget: el }) => {
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3"
      >
        <QueryState query={query}>
          {loadOlder && (
            <div className="pt-4 text-center">
              <Button
                variant="outline"
                size="sm"
                disabled={query.isPlaceholderData}
                onClick={() => {
                  const list = listRef.current;
                  if (list) anchor.current = list.scrollHeight - list.scrollTop;
                  loadOlder();
                }}
              >
                이전 메시지 보기
              </Button>
            </div>
          )}
          {messages.length === 0 && (
            <p className="py-16 text-center text-sm text-muted-foreground">
              첫 메시지를 보내보세요.
            </p>
          )}
          <ul>
            {toChatRows(messages).flatMap(({ message, isNewDay, isFirst }) => [
              isNewDay && (
                <li
                  key={`day-${message.id}`}
                  className="my-4 flex items-center gap-3 px-5 text-[11px] font-medium text-gray-400 before:h-px before:flex-1 before:bg-gray-200 after:h-px after:flex-1 after:bg-gray-200"
                >
                  {formatDateDivider(message.created_at)}
                </li>
              ),
              <Bubble
                key={message.id}
                message={message}
                isFirst={isFirst}
                isUnread={
                  message.is_mine &&
                  !message.is_deleted &&
                  otherReadId !== null &&
                  message.id > otherReadId
                }
                onDelete={() => setDeletingId(message.id)}
              />,
            ])}
          </ul>
        </QueryState>
      </div>

      <div className="shrink-0 border-t border-gray-100 bg-white px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-4">
        <MessageInput threadId={room.thread_id} label="메시지" submitLabel="보내기" />
      </div>

      <ConfirmDialog
        open={deletingId !== null}
        title="메시지를 삭제하시겠습니까?"
        description="상대에게도 '삭제된 메시지입니다'로 표시되며 되돌릴 수 없습니다."
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() =>
          deletingId !== null &&
          deleteMutation.mutate(deletingId, { onSettled: () => setDeletingId(null) })
        }
        onCancel={() => setDeletingId(null)}
      />
    </div>
  );
};

export default ChatRoomView;
