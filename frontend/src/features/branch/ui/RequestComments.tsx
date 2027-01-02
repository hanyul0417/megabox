import { useState } from 'react';

import { useDeleteMessageMutation } from '../api/queries';
import { formatTime } from '../model/request';
import { useThread } from '../model/useThread';

import { BranchAvatar } from './BranchAvatar';
import FileView from './FileView';
import MessageInput from './MessageInput';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';

/** 의뢰의 댓글. 상태를 바꾼 기록도 순서대로 함께 보인다 */
const RequestComments = ({ requestId }: { requestId: number }) => {
  const { query, messages, loadOlder } = useThread(requestId);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const deleteMutation = useDeleteMessageMutation(requestId);
  const count = messages.filter((m) => m.kind !== 'status' && !m.is_deleted).length;

  return (
    <section aria-label="댓글" className="space-y-4">
      <h3 className="text-base font-bold text-gray-900">
        댓글 <span className="text-mega-secondary tabular-nums">{count}</span>
      </h3>
      <QueryState query={query}>
        {loadOlder && (
          <Button variant="outline" size="sm" onClick={loadOlder}>
            이전 댓글 보기
          </Button>
        )}
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">
            아직 댓글이 없습니다. 궁금한 점을 남겨 보세요.
          </p>
        )}
        <ul className="divide-y divide-gray-100">
          {messages.map((message) => (
            <li key={message.id} className="py-3 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                <BranchAvatar
                  person={{
                    name: message.sender_name,
                    gender: message.sender_gender,
                    photo: message.sender_photo,
                  }}
                  className="size-7"
                />
                <span className="text-[13px] font-semibold text-gray-900">
                  {message.branch} · {message.sender_name}
                </span>
                <span className="tabular-nums">{formatTime(message.created_at)}</span>
                {message.is_mine && message.kind !== 'status' && !message.is_deleted && (
                  <button
                    type="button"
                    onClick={() => setDeletingId(message.id)}
                    className="ml-auto cursor-pointer rounded px-1 py-0.5 hover:text-gray-900 hover:underline"
                  >
                    삭제
                  </button>
                )}
              </div>
              <div className="mt-1 pl-9 text-sm leading-relaxed text-gray-700">
                {message.is_deleted ? (
                  <p className="text-gray-400">삭제된 댓글입니다.</p>
                ) : message.file ? (
                  <FileView file={message.file} />
                ) : (
                  <p className="break-anywhere whitespace-pre-wrap">
                    {message.kind === 'status' && (
                      <span className="mr-1.5 font-semibold text-mega">상태 변경</span>
                    )}
                    {message.content}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
        <MessageInput threadId={requestId} label="댓글" submitLabel="등록" />
      </QueryState>

      <ConfirmDialog
        open={deletingId !== null}
        title="댓글을 삭제하시겠습니까?"
        description="삭제하면 되돌릴 수 없습니다."
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() =>
          deletingId !== null &&
          deleteMutation.mutate(deletingId, { onSettled: () => setDeletingId(null) })
        }
        onCancel={() => setDeletingId(null)}
      />
    </section>
  );
};

export default RequestComments;
