import { useId, useState } from 'react';
import { toast } from 'sonner';

import { useCreateAdminUserMutation } from '../../api/queries';
import {
  CONTACT_FIELDS,
  PASSWORD_FIELD,
  PROFILE_FIELDS,
  validateDraft,
  WORK_FIELDS,
} from '../../model/staffField';

import FieldInput from './FieldInput';

import type { Draft, StaffField } from '../../model/staffField';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';

const pick = (fields: StaffField[], ...keys: StaffField['key'][]) =>
  fields.filter(({ key }) => keys.includes(key));

const FIELDS: StaffField[] = [
  {
    key: 'username',
    label: '아이디',
    type: 'text',
    required: true,
    minLength: 3,
    maxLength: 50,
  },
  PASSWORD_FIELD,
  ...pick(PROFILE_FIELDS, 'name'),
  ...pick(PROFILE_FIELDS, 'gender').map((field) => ({ ...field, required: true })),
  ...pick(PROFILE_FIELDS, 'position'),
  ...pick(CONTACT_FIELDS, 'phone'),
  ...pick(WORK_FIELDS, 'hire_date'),
];

interface AddStaffDialogProps {
  onCreated: (id: number) => void;
  onClose: () => void;
}

/** 꼭 필요한 것만 받고, 나머지는 만든 뒤 직원 화면에서 채운다 */
const AddStaffDialog = ({ onCreated, onClose }: AddStaffDialogProps) => {
  const id = useId();
  const [draft, setDraft] = useState<Draft>({ position: '크루' });
  const mutation = useCreateAdminUserMutation();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const error = validateDraft(FIELDS, draft);
    if (error) {
      toast.error(error);
      return;
    }
    const { username = '', password = '', name = '', position = '', gender } = draft;
    mutation.mutate(
      {
        username: username.trim(),
        password: password.trim(),
        name: name.trim(),
        position,
        gender,
        phone: draft.phone || undefined,
        hire_date: draft.hire_date || undefined,
      },
      {
        onSuccess: (user) => {
          toast.success(`${user.name}님을 추가했습니다. 시급과 계좌를 이어서 입력하세요.`);
          onCreated(user.id);
        },
        onError: (mutationError) => toast.error(getErrorMessage(mutationError)),
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <form noValidate onSubmit={handleSubmit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>직원 추가</DialogTitle>
            <DialogDescription>승인 없이 바로 로그인할 수 있는 계정을 만듭니다.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
            {FIELDS.map((field) => {
              const fieldId = `${id}-${field.key}`;
              return (
                <div
                  key={field.key}
                  className={`min-w-0 space-y-1.5 ${field.key === 'position' ? 'sm:col-span-2' : ''}`}
                >
                  <span id={fieldId} className="block text-sm font-medium text-gray-700">
                    {field.label}
                    {!field.required && <span className="font-normal text-gray-500"> (선택)</span>}
                  </span>
                  <FieldInput
                    id={fieldId}
                    field={field}
                    value={draft[field.key] ?? ''}
                    onChange={(value) => setDraft({ ...draft, [field.key]: value })}
                  />
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
              취소
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              추가
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddStaffDialog;
