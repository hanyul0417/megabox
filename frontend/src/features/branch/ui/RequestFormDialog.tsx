import { Paperclip, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { useSaveDevRequestMutation } from '../api/queries';
import { getFileError, KIND_LABELS, MAX_FILES, URGENCY_LABELS } from '../model/request';

import type { DevRequestDTO, SaveDevRequestDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

const Field = ({ id, label, children }: { id: string; label: string; children: ReactNode }) => (
  <div className="min-w-0 space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    {children}
  </div>
);

interface OptionSelectProps<K extends string> {
  id: string;
  value: K;
  labels: Record<K, string>;
  onChange: (value: K) => void;
}

const OptionSelect = <K extends string>({ id, value, labels, onChange }: OptionSelectProps<K>) => (
  <Select value={value} onValueChange={(next) => onChange(next as K)}>
    <SelectTrigger id={id} className="w-full">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {(Object.entries(labels) as [K, string][]).map(([key, label]) => (
        <SelectItem key={key} value={key}>
          {label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

interface RequestFormDialogProps {
  /** 있으면 수정 */
  request?: DevRequestDTO;
  onClose: () => void;
  onSaved?: (id: number) => void;
}

const RequestFormDialog = ({ request, onClose, onSaved }: RequestFormDialogProps) => {
  const [form, setForm] = useState<SaveDevRequestDTO>({
    title: request?.title ?? '',
    kind: request?.kind ?? 'feature',
    screen: request?.screen ?? '',
    content: request?.content ?? '',
    urgency: request?.urgency ?? 'normal',
    desired_date: request?.desired_date ?? null,
  });
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [removedFileIds, setRemovedFileIds] = useState<number[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const { mutate, isPending } = useSaveDevRequestMutation();

  const set = (changes: Partial<SaveDevRequestDTO>) => setForm((prev) => ({ ...prev, ...changes }));
  const keptFiles = (request?.files ?? []).filter(({ id }) => !removedFileIds.includes(id));
  const room = MAX_FILES - keptFiles.length - newFiles.length;
  const canSave = !!form.title.trim() && !!form.content.trim() && !isPending;

  const addFiles = (files: File[]) => {
    const valid = files.filter((file) => {
      const error = getFileError(file);
      if (error) toast.error(error);
      return !error;
    });
    if (valid.length > room) toast.error(`파일은 ${MAX_FILES}개까지 첨부할 수 있습니다.`);
    setNewFiles((prev) => [...prev, ...valid.slice(0, room)]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    mutate(
      { id: request?.id, data: form, newFiles, removedFileIds },
      {
        onSuccess: ({ id }) => {
          onClose();
          onSaved?.(id);
        },
      },
    );
  };

  const fileRows = [
    ...keptFiles.map(({ id, filename }) => ({
      key: `old-${id}`,
      name: filename,
      remove: () => setRemovedFileIds((prev) => [...prev, id]),
    })),
    ...newFiles.map((file, index) => ({
      key: `new-${index}`,
      name: file.name,
      remove: () => setNewFiles((prev) => prev.filter((item) => item !== file)),
    })),
  ];

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{request ? '개발의뢰 수정' : '개발의뢰 작성'}</DialogTitle>
          <DialogDescription>
            검토가 시작되면 내용을 고칠 수 없습니다. 그 뒤에는 댓글로 남겨 주세요.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field id="request-title" label="제목">
            <Input
              id="request-title"
              maxLength={100}
              value={form.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="request-kind" label="종류">
              <OptionSelect
                id="request-kind"
                value={form.kind}
                labels={KIND_LABELS}
                onChange={(kind) => set({ kind })}
              />
            </Field>
            <Field id="request-urgency" label="급한 정도">
              <OptionSelect
                id="request-urgency"
                value={form.urgency}
                labels={URGENCY_LABELS}
                onChange={(urgency) => set({ urgency })}
              />
            </Field>
            <Field id="request-screen" label="관련 화면 (선택)">
              <Input
                id="request-screen"
                placeholder="예: 매점 > 재고"
                maxLength={100}
                value={form.screen}
                onChange={(e) => set({ screen: e.target.value })}
              />
            </Field>
            <Field id="request-desired" label="희망 날짜 (선택)">
              <Input
                id="request-desired"
                type="date"
                value={form.desired_date ?? ''}
                onChange={(e) => set({ desired_date: e.target.value || null })}
              />
            </Field>
          </div>
          <Field id="request-content" label="내용">
            <Textarea
              id="request-content"
              className="min-h-40"
              placeholder="지금 불편한 점과 원하는 모습을 적어 주세요."
              maxLength={5000}
              value={form.content}
              onChange={(e) => set({ content: e.target.value })}
            />
          </Field>
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={room <= 0}
              onClick={() => fileRef.current?.click()}
            >
              <Paperclip className="size-4" />
              사진·파일 첨부 ({fileRows.length}/{MAX_FILES})
            </Button>
            <input
              ref={fileRef}
              type="file"
              multiple
              aria-label="첨부할 파일"
              className="hidden"
              onChange={(e) => {
                addFiles([...(e.target.files ?? [])]);
                e.target.value = '';
              }}
            />
            {fileRows.length > 0 && (
              <ul className="space-y-1 text-sm text-gray-700">
                {fileRows.map(({ key, name, remove }) => (
                  <li key={key} className="flex items-center gap-2">
                    <span className="min-w-0 truncate">{name}</span>
                    <button
                      type="button"
                      aria-label={`${name} 빼기`}
                      onClick={remove}
                      className="cursor-pointer rounded p-1 text-gray-500 hover:text-danger"
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {isPending ? <Spinner className="size-4" /> : request ? '수정' : '등록'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RequestFormDialog;
