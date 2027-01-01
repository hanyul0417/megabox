import { CalendarDays, Check, Eye, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { useDeleteHandoverMutation, useReadHandoverMutation } from '../api/queries';
import { getConfirmers } from '../model/confirm';

import AuthorAvatar from './AuthorAvatar';
import CommentForm from './CommentForm';
import HandoverComment from './HandoverComment';
import HandoverDateForm from './HandoverDateForm';
import HandoverForm from './HandoverForm';
import MentionText from './MentionText';

import type { HandoverAdminDTO, HandoverNoteDTO } from '../api/dto';
import type { GetAuthorColor } from '../model/authorColors';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib/utils';

interface HandoverCardProps {
  note: HandoverNoteDTO;
  admins: HandoverAdminDTO[];
  getColor: GetAuthorColor;
  myId: number | undefined;
  /** 알림을 눌러 들어온 글 */
  isFocused: boolean;
}

const HandoverCard = ({ note, admins, getColor, myId, isFocused }: HandoverCardProps) => {
  const cardRef = useRef<HTMLElement>(null);
  const [isCommenting, setIsCommenting] = useState(false);
  const [dialog, setDialog] = useState<'edit' | 'date' | 'delete' | null>(null);
  const readMutation = useReadHandoverMutation();
  const deleteMutation = useDeleteHandoverMutation();

  const isMine = note.author_id === myId;
  const isRead = myId !== undefined && note.read_user_ids.includes(myId);
  const confirmers = getConfirmers(note, admins);
  const isConfirmer = confirmers.some((admin) => admin.id === myId);
  const getNames = (read: boolean) =>
    confirmers.filter((a) => note.read_user_ids.includes(a.id) === read).map((a) => a.name);
  const readNames = getNames(true);
  // 지정한 글은 누가 확인해야 하는지 보이도록 미확인 이름도 표시한다
  const unreadNames = note.confirm_all ? [] : getNames(false);
  // 해당 날짜에 쓴 글은 시각만, 다른 날 쓴 글은 날짜까지 표시
  const writtenAt = `${
    note.created_at.startsWith(note.handover_date)
      ? ''
      : `${note.created_at.slice(5, 10).replace('-', '.')} `
  }${note.created_at.slice(11, 16)}`;

  useEffect(() => {
    if (isFocused) cardRef.current?.scrollIntoView({ block: 'center' });
  }, [isFocused]);

  return (
    <article
      ref={cardRef}
      className={cn(
        'rounded-2xl border border-gray-200 bg-white p-4 sm:p-5',
        isFocused && 'border-mega-secondary ring-2 ring-mega-secondary/20',
      )}
    >
      <header className="flex items-center gap-2.5">
        <AuthorAvatar name={note.author_name} color={getColor(note.author_id)} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-gray-900">
            {note.author_name}
            {note.part && (
              <span className="rounded-md bg-ice-soft px-1.5 py-0.5 text-[11px] leading-none font-bold text-mega">
                {note.part}
              </span>
            )}
            {note.is_important && (
              <span className="rounded-md bg-danger-bg px-1.5 py-0.5 text-[11px] leading-none font-bold text-danger">
                중요
              </span>
            )}
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {writtenAt}
            {note.edited_at && ' (수정됨)'}
          </p>
        </div>
        <div className="-mr-2 flex shrink-0">
          {isMine ? (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setDialog('edit')}
              aria-label="인수인계 수정"
              title="수정"
            >
              <Pencil className="size-4" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setDialog('date')}
              aria-label="인수인계 날짜 변경"
              title="날짜 변경"
            >
              <CalendarDays className="size-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDialog('delete')}
            className="text-gray-400 hover:bg-red-50 hover:text-red-500"
            aria-label="인수인계 삭제"
            title="삭제"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </header>

      <p className="break-anywhere mt-3 text-[15px] leading-relaxed whitespace-pre-wrap text-gray-800">
        <MentionText text={note.content} admins={admins} />
      </p>

      <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Eye className="size-3.5 shrink-0" />
          확인 {readNames.length}/{confirmers.length}
          {readNames.length > 0 && ` · ${readNames.join(', ')}`}
        </span>
        {unreadNames.length > 0 && <span>미확인 {unreadNames.join(', ')}</span>}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {isConfirmer && (
          <Button
            variant={isRead ? 'ghost' : 'default'}
            size="sm"
            aria-pressed={isRead}
            onClick={() => readMutation.mutate({ id: note.id, read: !isRead })}
            disabled={readMutation.isPending}
          >
            <Check className="size-4" />
            {isRead ? '확인함' : '확인'}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => setIsCommenting(true)}>
          <MessageSquare className="size-4" />
          댓글{note.comments.length > 0 && ` ${note.comments.length}`}
        </Button>
      </div>

      {(note.comments.length > 0 || isCommenting) && (
        <div className="mt-4 space-y-4 border-t border-gray-100 pt-4">
          {note.comments.length > 0 && (
            <ul className="space-y-3.5">
              {note.comments.map((comment) => (
                <HandoverComment
                  key={comment.id}
                  noteId={note.id}
                  comment={comment}
                  admins={admins}
                  color={getColor(comment.author_id)}
                  isMine={comment.author_id === myId}
                />
              ))}
            </ul>
          )}
          {isCommenting && (
            <CommentForm noteId={note.id} admins={admins} onClose={() => setIsCommenting(false)} />
          )}
        </div>
      )}

      {dialog === 'edit' && (
        <Dialog open onOpenChange={(open) => !open && setDialog(null)}>
          <DialogContent
            aria-describedby={undefined}
            onEscapeKeyDown={(e) => {
              // 태그 목록이 열려 있으면 Esc 로 목록만 닫는다
              if (document.activeElement?.getAttribute('aria-expanded') === 'true') {
                e.preventDefault();
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>인수인계 수정</DialogTitle>
            </DialogHeader>
            <HandoverForm
              note={note}
              admins={admins}
              defaultDate={note.handover_date}
              onSaved={() => setDialog(null)}
            />
          </DialogContent>
        </Dialog>
      )}
      {dialog === 'date' && (
        <Dialog open onOpenChange={(open) => !open && setDialog(null)}>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>날짜 변경</DialogTitle>
            </DialogHeader>
            <HandoverDateForm note={note} onSaved={() => setDialog(null)} />
          </DialogContent>
        </Dialog>
      )}
      <ConfirmDialog
        open={dialog === 'delete'}
        title="인수인계를 삭제하시겠습니까?"
        description={`${note.author_name}님의 인수인계와 댓글이 함께 삭제되며 되돌릴 수 없습니다.`}
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(note.id, { onSuccess: () => setDialog(null) })}
        onCancel={() => setDialog(null)}
      />
    </article>
  );
};

export default HandoverCard;
