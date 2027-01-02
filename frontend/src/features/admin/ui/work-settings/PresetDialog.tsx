import { useState } from 'react';
import { toast } from 'sonner';

import { useCreateShiftPresetMutation, useUpdateShiftPresetMutation } from '../../api/queries';

import PresetPreview from './PresetPreview';

import type { ShiftPresetDTO } from '../../api/dto';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import TimeInput from '@/shared/ui/TimeInput';

const COLORS = [
  ['border_color', '테두리 색'],
  ['font_color', '글자 색'],
] as const;

interface PresetDialogProps {
  /** 없으면 새로 추가한다 */
  preset?: ShiftPresetDTO;
  nextSortOrder: number;
  onClose: () => void;
}

const PresetDialog = ({ preset, nextSortOrder, onClose }: PresetDialogProps) => {
  const [form, setForm] = useState({
    label: preset?.label ?? '',
    start_time: preset?.start_time ?? '',
    end_time: preset?.end_time ?? '',
    border_color: preset?.border_color ?? '#e5e7eb',
    font_color: preset?.font_color ?? '#374151',
  });
  const createMutation = useCreateShiftPresetMutation();
  const updateMutation = useUpdateShiftPresetMutation();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const isValid = Boolean(form.label.trim() && form.start_time && form.end_time);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const options = {
      onSuccess: onClose,
      onError: (error: unknown) => {
        toast.error(getErrorMessage(error));
      },
    };
    if (preset) updateMutation.mutate({ id: preset.id, data: form }, options);
    else createMutation.mutate({ ...form, sort_order: nextSortOrder }, options);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>시프트 프리셋 {preset ? '수정' : '추가'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="preset-label">이름</Label>
            <Input
              id="preset-label"
              placeholder="예: 오전, 미들, 막입"
              maxLength={20}
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="preset-start">시작</Label>
              <TimeInput
                id="preset-start"
                value={form.start_time}
                onChange={(start_time) => setForm((prev) => ({ ...prev, start_time }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="preset-end">끝</Label>
              <TimeInput
                id="preset-end"
                value={form.end_time}
                onChange={(end_time) => setForm((prev) => ({ ...prev, end_time }))}
              />
            </div>
            {COLORS.map(([key, label]) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`preset-${key}`}>{label}</Label>
                <input
                  id={`preset-${key}`}
                  type="color"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="h-10 w-full cursor-pointer rounded-lg border border-gray-200 bg-white p-1"
                />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            미리보기
            <PresetPreview {...form} label={form.label || '이름'} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={isPending || !isValid}>
              저장
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PresetDialog;
