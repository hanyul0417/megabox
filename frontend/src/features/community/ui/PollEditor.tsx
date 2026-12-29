import { format } from 'date-fns';
import { Plus, X } from 'lucide-react';

import { MAX_POLL_OPTIONS, type PollDraft } from '../model/poll';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Switch } from '@/shared/components/ui/switch';

interface PollEditorProps {
  value: PollDraft;
  onChange: (value: PollDraft) => void;
  onRemove: () => void;
}

/** 새 글에 넣을 투표 입력 */
export function PollEditor({ value, onChange, onRemove }: PollEditorProps) {
  const set = (patch: Partial<PollDraft>) => onChange({ ...value, ...patch });

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-900">투표</p>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
          투표 빼기
        </Button>
      </div>

      {value.options.map((option, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            value={option}
            onChange={(e) =>
              set({ options: value.options.map((o, i) => (i === index ? e.target.value : o)) })
            }
            placeholder={`항목 ${index + 1}`}
            aria-label={`투표 항목 ${index + 1}`}
            maxLength={100}
            className="h-11"
          />
          {value.options.length > 2 && (
            <button
              type="button"
              onClick={() => set({ options: value.options.filter((_, i) => i !== index) })}
              aria-label={`투표 항목 ${index + 1} 삭제`}
              className="flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      ))}

      {value.options.length < MAX_POLL_OPTIONS && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => set({ options: [...value.options, ''] })}
          className="self-start"
        >
          <Plus className="size-4" />
          항목 추가
        </Button>
      )}

      <div className="flex flex-col gap-3 border-t border-gray-100 pt-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="poll-multiple">여러 개 선택</Label>
          <Switch
            id="poll-multiple"
            checked={value.multiple}
            onCheckedChange={(multiple) => set({ multiple })}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="poll-anonymous">익명 투표</Label>
          <Switch
            id="poll-anonymous"
            checked={value.anonymous}
            onCheckedChange={(anonymous) => set({ anonymous })}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="poll-closes-on">마감일 (선택)</Label>
          <Input
            id="poll-closes-on"
            type="date"
            min={format(new Date(), 'yyyy-MM-dd')}
            value={value.closesOn}
            onChange={(e) => set({ closesOn: e.target.value })}
            className="h-10 w-40"
          />
        </div>
      </div>
      <p className="text-xs text-gray-500">등록한 뒤에는 투표를 고칠 수 없습니다.</p>
    </div>
  );
}
