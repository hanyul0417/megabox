import { useState } from 'react';

import { useSetHandoverDateMutation } from '../api/queries';

import type { HandoverNoteDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';

interface HandoverDateFormProps {
  note: HandoverNoteDTO;
  onSaved: () => void;
}

/** 다른 관리자가 쓴 글의 날짜만 바꾼다 */
const HandoverDateForm = ({ note, onSaved }: HandoverDateFormProps) => {
  const [date, setDate] = useState(note.handover_date);
  const { mutate, isPending } = useSetHandoverDateMutation();
  const canSubmit = Boolean(date) && date !== note.handover_date && !isPending;
  const inputId = `handover-${note.id}-move-date`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) mutate({ id: note.id, date }, { onSuccess: onSaved });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor={inputId}>날짜</Label>
        <Input
          id={inputId}
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          disabled={isPending}
          required
        />
      </div>
      <Button type="submit" className="w-full" disabled={!canSubmit}>
        {isPending ? <Spinner className="size-4" /> : '변경'}
      </Button>
    </form>
  );
};

export default HandoverDateForm;
