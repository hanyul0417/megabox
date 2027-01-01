import { useState } from 'react';

import { useDeleteHandoverCommentMutation } from '../api/queries';

import AuthorAvatar from './AuthorAvatar';
import CommentForm from './CommentForm';
import MentionText from './MentionText';

import type { HandoverAdminDTO, HandoverCommentDTO } from '../api/dto';
import type { AuthorColor } from '../model/authorColors';

import ConfirmDialog from '@/shared/components/ui/confirm-dialog';

interface HandoverCommentProps {
  noteId: number;
  comment: HandoverCommentDTO;
  admins: HandoverAdminDTO[];
  color: AuthorColor;
  isMine: boolean;
}

const actionCls = 'rounded px-1 py-0.5 hover:text-gray-900 hover:underline';

const HandoverComment = ({ noteId, comment, admins, color, isMine }: HandoverCommentProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const deleteMutation = useDeleteHandoverCommentMutation();

  return (
    <li className="flex gap-2.5">
      <AuthorAvatar name={comment.author_name} color={color} className="size-6 text-[10px]" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span className="text-[13px] font-semibold text-gray-900">{comment.author_name}</span>
          <span className="tabular-nums">
            {comment.created_at.slice(5, 10).replace('-', '.')} {comment.created_at.slice(11, 16)}
            {comment.edited_at && ' (수정됨)'}
          </span>
          {!isEditing && (
            <span className="ml-auto flex gap-1">
              {isMine && (
                <button type="button" className={actionCls} onClick={() => setIsEditing(true)}>
                  수정
                </button>
              )}
              <button type="button" className={actionCls} onClick={() => setIsDeleteOpen(true)}>
                삭제
              </button>
            </span>
          )}
        </div>
        {isEditing ? (
          <div className="mt-1.5">
            <CommentForm
              noteId={noteId}
              comment={comment}
              admins={admins}
              onClose={() => setIsEditing(false)}
            />
          </div>
        ) : (
          <p className="break-anywhere mt-0.5 text-sm leading-relaxed whitespace-pre-wrap text-gray-700">
            <MentionText text={comment.content} admins={admins} />
          </p>
        )}
      </div>

      <ConfirmDialog
        open={isDeleteOpen}
        title="댓글을 삭제하시겠습니까?"
        description={`${comment.author_name}님의 댓글이 삭제되며 되돌릴 수 없습니다.`}
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() =>
          deleteMutation.mutate(comment.id, { onSuccess: () => setIsDeleteOpen(false) })
        }
        onCancel={() => setIsDeleteOpen(false)}
      />
    </li>
  );
};

export default HandoverComment;
