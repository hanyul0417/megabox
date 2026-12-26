import { useState } from 'react';

import { useSaveHandoverCommentMutation } from '../api/queries';

import type { HandoverCommentDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

const MAX_COMMENT = 1000;

interface CommentFormProps {
  noteId: number;
  /** 있으면 수정 */
  comment?: HandoverCommentDTO;
  onClose: () => void;
}

const CommentForm = ({ noteId, comment, onClose }: CommentFormProps) => {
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
      <Textarea
        aria-label="댓글"
        className="max-h-48 min-h-11"
        placeholder="댓글을 입력하세요"
        maxLength={MAX_COMMENT}
        value={content}
        onChange={(e) => setContent(e.target.value)}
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
