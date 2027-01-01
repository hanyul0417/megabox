import { useState } from 'react';

import { useSaveHandoverCommentMutation } from '../api/queries';

import MentionTextarea from './MentionTextarea';

import type { HandoverAdminDTO, HandoverCommentDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';

const MAX_COMMENT = 1000;

interface CommentFormProps {
  noteId: number;
  /** 있으면 수정 */
  comment?: HandoverCommentDTO;
  admins: HandoverAdminDTO[];
  onClose: () => void;
}

const CommentForm = ({ noteId, comment, admins, onClose }: CommentFormProps) => {
  const [content, setContent] = useState(comment?.content ?? '');
  const saveMutation = useSaveHandoverCommentMutation(noteId, comment?.id);
  const isPending = saveMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isPending) return;
    saveMutation.mutate(content.trim(), { onSuccess: onClose });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <MentionTextarea
        aria-label="댓글"
        className="max-h-48 min-h-11"
        placeholder="댓글을 입력하세요 (@로 관리자 태그)"
        maxLength={MAX_COMMENT}
        value={content}
        onChange={setContent}
        admins={admins}
        disabled={isPending}
        autoFocus
      />
      <div className="flex justify-end gap-1.5">
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isPending}>
          취소
        </Button>
        <Button type="submit" size="sm" disabled={!content.trim() || isPending}>
          {isPending ? <Spinner className="size-4" /> : comment ? '수정' : '등록'}
        </Button>
      </div>
    </form>
  );
};

export default CommentForm;
