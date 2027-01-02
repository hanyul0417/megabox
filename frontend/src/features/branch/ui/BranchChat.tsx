import { useEffect, useRef, useState } from 'react';

import { useDeleteMessageMutation } from '../api/queries';
import { formatTime } from '../model/request';
import { LOBBY, useThread } from '../model/useThread';

import FileView from './FileView';
import MessageInput from './MessageInput';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';
import { cn } from '@/shared/lib/utils';

/** 두 지점 관리자가 모두 함께 쓰는 채팅방 */
const BranchChat = () => {
  const { query, messages, lastId, loadOlder } = useThread(LOBBY);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const deleteMutation = useDeleteMessageMutation(LOBBY);
  const listRef = useRef<HTMLDivElement>(null);
  /** 위로 올려 지난 내용을 보고 있으면 새 메시지가 와도 내리지 않는다 */
  const atBottom = useRef(true);
  const lastIsMine = messages.at(-1)?.is_mine ?? false;

  useEffect(() => {
    const list = listRef.current;
    if (list && (atBottom.current || lastIsMine)) list.scrollTop = list.scrollHeight;
  }, [lastId, lastIsMine]);

  return (
    <div className="flex h-[calc(100dvh-15rem)] min-h-96 flex-col gap-4">
      <div
        ref={listRef}
        onScroll={({ currentTarget: el }) => {
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <QueryState query={query}>
          {loadOlder && (
            <div className="mb-4 text-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  atBottom.current = false;
                  loadOlder();
                }}
              >
                이전 메시지 보기
              </Button>
            </div>
          )}
          {messages.length === 0 && (
            <p className="py-16 text-center text-sm text-muted-foreground">
              아직 메시지가 없습니다. 먼저 인사를 남겨 보세요.
            </p>
          )}
          <ul className="space-y-3">
            {messages.map((message) => (
              <li
                key={message.id}
                className={cn('flex flex-col', message.is_mine ? 'items-end' : 'items-start')}
              >
                <div className="mb-1 flex items-center gap-2 text-xs text-gray-500">
                  {!message.is_mine && (
                    <span className="font-semibold text-gray-900">
                      {message.branch} · {message.sender_name}
                    </span>
                  )}
                  <span className="tabular-nums">{formatTime(message.created_at)}</span>
                  {message.is_mine && !message.is_deleted && (
                    <button
                      type="button"
                      onClick={() => setDeletingId(message.id)}
                      className="cursor-pointer rounded px-1 hover:text-gray-900 hover:underline"
                    >
                      삭제
                    </button>
                  )}
                </div>
                {message.file ? (
                  <div className="max-w-[80%]">
                    <FileView file={message.file} />
                  </div>
                ) : (
                  <p
                    className={cn(
                      'break-anywhere max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap',
                      message.is_deleted
                        ? 'bg-gray-50 text-gray-400'
                        : message.is_mine
                          ? 'bg-mega text-white'
                          : 'bg-gray-100 text-gray-900',
                    )}
                  >
                    {message.is_deleted ? '삭제된 메시지입니다.' : message.content}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </QueryState>
      </div>
      <MessageInput threadId={LOBBY} label="메시지" submitLabel="보내기" />

      <ConfirmDialog
        open={deletingId !== null}
        title="메시지를 삭제하시겠습니까?"
        description="두 지점 모두에서 사라지며 되돌릴 수 없습니다."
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

export default BranchChat;
