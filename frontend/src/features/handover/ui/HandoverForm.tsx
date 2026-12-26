import { useState } from 'react';

import { useSaveHandoverMutation } from '../api/queries';

import type { HandoverNoteDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

const MAX_CONTENT = 5000;

interface HandoverFormProps {
  /** 있으면 수정 */
  note?: HandoverNoteDTO;
  /** 날짜를 직접 고르기 전까지 쓰는 기본값 (YYYY-MM-DD) */
  defaultDate: string;
  onSaved?: (date: string) => void;
}

const HandoverForm = ({ note, defaultDate, onSaved }: HandoverFormProps) => {
  const [pickedDate, setPickedDate] = useState(note?.handover_date);
  const [content, setContent] = useState(note?.content ?? '');
  const [isImportant, setIsImportant] = useState(note?.is_important ?? false);
  const saveMutation = useSaveHandoverMutation(note?.id);
  const isPending = saveMutation.isPending;
  const date = pickedDate ?? defaultDate;
  const idPrefix = `handover-${note?.id ?? 'new'}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !date || isPending) return;
    saveMutation.mutate(
      { handover_date: date, content: content.trim(), is_important: isImportant },
      {
        onSuccess: () => {
          if (!note) {
            setContent('');
            setIsImportant(false);
            setPickedDate(undefined);
          }
          onSaved?.(date);
        },
      },
    );
  };

  return (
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

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-content`}>
          내용 <span className="text-destructive">*</span>
        </Label>
        <Textarea
          id={`${idPrefix}-content`}
          className="max-h-80 min-h-32"
          placeholder="다음 근무자에게 전달할 내용을 입력하세요"
          maxLength={MAX_CONTENT}
          value={content}
          onChange={(e) => setContent(e.target.value)}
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

      <Button type="submit" className="w-full" disabled={!content.trim() || !date || isPending}>
        {isPending ? <Spinner className="size-4" /> : note ? '수정' : '등록'}
      </Button>
    </form>
  );
};

export default HandoverForm;
