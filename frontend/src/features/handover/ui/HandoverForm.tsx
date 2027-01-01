import { useState } from 'react';

import { useHandoverPartsQuery, useSaveHandoverMutation } from '../api/queries';

import MentionTextarea from './MentionTextarea';
import PartDialog from './PartDialog';

import type { HandoverAdminDTO, HandoverNoteDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';
import { useAuthStore } from '@/shared/model/authStore';

const MAX_CONTENT = 5000;
const legendCls = 'text-sm font-medium text-gray-900';

/** 'all' 은 전체, 빈 배열은 미설정 */
type Confirmers = 'all' | number[];

const getInitialConfirmers = (note?: HandoverNoteDTO): Confirmers => {
  if (!note) return [];
  return note.confirm_all ? 'all' : note.confirm_user_ids;
};

interface HandoverFormProps {
  /** 있으면 수정 */
  note?: HandoverNoteDTO;
  admins: HandoverAdminDTO[];
  /** 날짜를 직접 고르기 전까지 쓰는 기본값 (YYYY-MM-DD) */
  defaultDate: string;
  onSaved?: (date: string) => void;
}

const HandoverForm = ({ note, admins, defaultDate, onSaved }: HandoverFormProps) => {
  const [pickedDate, setPickedDate] = useState(note?.handover_date);
  const [pickedPart, setPickedPart] = useState(note?.part ?? null);
  const [confirmers, setConfirmers] = useState(() => getInitialConfirmers(note));
  const [content, setContent] = useState(note?.content ?? '');
  const [isImportant, setIsImportant] = useState(note?.is_important ?? false);
  const [isPartDialogOpen, setIsPartDialogOpen] = useState(false);
  const { data: parts = [] } = useHandoverPartsQuery();
  const saveMutation = useSaveHandoverMutation(note?.id);
  const myId = useAuthStore((state) => state.user?.id);
  const isPending = saveMutation.isPending;
  const date = pickedDate ?? defaultDate;
  const idPrefix = `handover-${note?.id ?? 'new'}`;

  // 삭제된 파트로 쓴 글을 수정할 때는 그 파트도 고를 수 있다
  const partNames = [
    ...new Set([...parts.map((part) => part.name), ...(note?.part ? [note.part] : [])]),
  ];
  const part = partNames.find((name) => name === pickedPart) ?? null;

  const candidates = admins.filter((admin) => admin.id !== myId);
  const isAll = confirmers === 'all';
  // 지정한 뒤 관리자에서 빠진 사람은 제외한다
  const confirmIds = isAll
    ? []
    : candidates.filter((admin) => confirmers.includes(admin.id)).map((admin) => admin.id);
  const hasConfirmers = isAll || confirmIds.length > 0;
  const canSubmit = Boolean(content.trim() && date && part && hasConfirmers) && !isPending;

  const toggleConfirmer = (id: number) =>
    setConfirmers(
      confirmIds.includes(id) ? confirmIds.filter((other) => other !== id) : [...confirmIds, id],
    );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !part) return;
    saveMutation.mutate(
      {
        handover_date: date,
        content: content.trim(),
        is_important: isImportant,
        part,
        confirm_all: isAll,
        confirm_user_ids: confirmIds,
      },
      {
        onSuccess: () => {
          if (!note) {
            setContent('');
            setIsImportant(false);
            setPickedDate(undefined);
            setPickedPart(null);
            setConfirmers([]);
          }
          onSaved?.(date);
        },
      },
    );
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-date`}>날짜</Label>
          <Input
            id={`${idPrefix}-date`}
            type="date"
            value={date}
            onChange={(e) => setPickedDate(e.target.value)}
            disabled={isPending}
            required
          />
        </div>

        <fieldset className="space-y-1.5" disabled={isPending}>
          <div className="flex items-center justify-between">
            <legend className={legendCls}>
              파트 <span className="text-destructive">*</span>
            </legend>
            <button
              type="button"
              onClick={() => setIsPartDialogOpen(true)}
              className="rounded text-xs font-medium text-mega-secondary hover:underline"
            >
              파트 관리
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {partNames.map((name) => (
              <Button
                key={name}
                type="button"
                size="sm"
                variant={name === part ? 'default' : 'outline'}
                aria-pressed={name === part}
                onClick={() => setPickedPart(name)}
              >
                {name}
              </Button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-1.5" disabled={isPending}>
          <legend className={legendCls}>
            확인할 사람 <span className="text-destructive">*</span>
          </legend>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={isAll ? 'default' : 'outline'}
              aria-pressed={isAll}
              onClick={() => setConfirmers(isAll ? [] : 'all')}
            >
              전체
            </Button>
            {candidates.map((admin) => {
              const isSelected = confirmIds.includes(admin.id);
              return (
                <Button
                  key={admin.id}
                  type="button"
                  size="sm"
                  variant={isSelected ? 'default' : 'outline'}
                  aria-pressed={isSelected}
                  onClick={() => toggleConfirmer(admin.id)}
                >
                  {admin.name}
                </Button>
              );
            })}
          </div>
          {!hasConfirmers && (
            <p className="text-xs text-muted-foreground">
              미설정 · 확인할 사람을 지정해야 등록할 수 있습니다.
            </p>
          )}
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-content`}>
            내용 <span className="text-destructive">*</span>
          </Label>
          <MentionTextarea
            id={`${idPrefix}-content`}
            className="max-h-80 min-h-32"
            placeholder="다음 근무자에게 전달할 내용을 입력하세요 (@로 관리자 태그)"
            maxLength={MAX_CONTENT}
            value={content}
            onChange={setContent}
            admins={admins}
            disabled={isPending}
          />
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-gray-700">
          <Checkbox
            checked={isImportant}
            onCheckedChange={(checked) => setIsImportant(checked === true)}
            disabled={isPending}
          />
          중요한 내용으로 표시
        </label>

        <Button type="submit" className="w-full" disabled={!canSubmit}>
          {isPending ? <Spinner className="size-4" /> : note ? '수정' : '등록'}
        </Button>
      </form>
      {isPartDialogOpen && <PartDialog parts={parts} onClose={() => setIsPartDialogOpen(false)} />}
    </>
  );
};

export default HandoverForm;
