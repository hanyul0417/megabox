import { useId, useState } from 'react';
import { toast } from 'sonner';

import { useUpdateAdminUserMutation } from '../../api/queries';
import { formatField, getChanges, maskSsn, toDraft, validateDraft } from '../../model/staffField';
import StandardCard from '../StandardCard';

import FieldInput from './FieldInput';

import type { AdminUserDTO } from '../../api/dto';
import type { Draft, StaffField } from '../../model/staffField';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

interface InfoCardProps {
  title: string;
  user: AdminUserDTO;
  fields: StaffField[];
  /** 눈에 띄게 보여줄 항목과 그 이유 */
  warnings?: Partial<Record<StaffField['key'], string>>;
  className?: string;
}

/** 직원 정보 묶음. 수정을 누르면 그 자리에서 입력칸으로 바뀐다 */
const InfoCard = ({ title, user, fields, warnings = {}, className }: InfoCardProps) => {
  const id = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [isSsnVisible, setIsSsnVisible] = useState(false);
  const mutation = useUpdateAdminUserMutation();

  const handleSave = (values: Draft) => {
    // 원래 비어 있던 항목 때문에 다른 항목까지 못 고치지 않게 바꾼 것만 확인한다
    const initial = toDraft(user, fields);
    const error = validateDraft(
      fields.filter(({ key }) => values[key] !== initial[key]),
      values,
    );
    if (error) {
      toast.error(error);
      return;
    }
    const data = getChanges(user, fields, values);
    if (Object.keys(data).length === 0) {
      setDraft(null);
      return;
    }
    mutation.mutate(
      { memberId: user.id, data },
      {
        onSuccess: () => {
          toast.success(`${user.name}님의 ${title} 정보를 저장했습니다.`);
          setDraft(null);
        },
        onError: (mutationError) => toast.error(getErrorMessage(mutationError)),
      },
    );
  };

  if (draft) {
    return (
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(draft);
        }}
        className={className}
      >
        <StandardCard
          title={title}
          className="border-mega"
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={mutation.isPending}
                onClick={() => setDraft(null)}
              >
                취소
              </Button>
              <Button type="submit" size="sm" disabled={mutation.isPending}>
                저장
              </Button>
            </>
          }
        >
          <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
            {fields.map((field) => {
              const fieldId = `${id}-${field.key}`;
              return (
                <div key={field.key} className="min-w-0 space-y-1.5">
                  <span id={fieldId} className="block text-sm font-medium text-gray-700">
                    {field.label}
                  </span>
                  <FieldInput
                    id={fieldId}
                    field={field}
                    value={draft[field.key] ?? ''}
                    onChange={(value) => setDraft({ ...draft, [field.key]: value })}
                  />
                  {field.hint && <p className="text-xs text-gray-500">{field.hint}</p>}
                </div>
              );
            })}
          </div>
        </StandardCard>
      </form>
    );
  }

  return (
    <StandardCard
      title={title}
      className={className}
      actions={
        <Button
          variant="outline"
          size="sm"
          aria-label={`${title} 수정`}
          onClick={() => setDraft(toDraft(user, fields))}
        >
          수정
        </Button>
      }
    >
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {fields.map((field) => {
          const warning = warnings[field.key];
          const isSsn = field.type === 'ssn' && Boolean(user.ssn);
          return (
            <div key={field.key} className="flex min-w-0 items-baseline gap-3">
              <dt className="w-36 shrink-0 text-sm text-gray-600">{field.label}</dt>
              <dd
                className={cn(
                  'break-anywhere min-w-0 text-[15px] font-medium tabular-nums',
                  warning ? 'text-danger' : 'text-gray-900',
                )}
              >
                {isSsn && !isSsnVisible ? maskSsn(user.ssn ?? '') : formatField(user, field)}
                {warning && <span className="ml-1.5 text-xs font-semibold">{warning}</span>}
                {isSsn && (
                  <button
                    type="button"
                    onClick={() => setIsSsnVisible(!isSsnVisible)}
                    className="ml-2 cursor-pointer text-xs font-semibold text-mega underline"
                  >
                    {isSsnVisible ? '가리기' : '보기'}
                  </button>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </StandardCard>
  );
};

export default InfoCard;
