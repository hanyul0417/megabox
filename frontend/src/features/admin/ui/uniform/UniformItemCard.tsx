import { format } from 'date-fns';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import {
  useIssueUniformMutation,
  useRemoveUniformMutation,
  useReturnUniformMutation,
} from '../../api/queries';
import { describeUniform, formatDate } from '../../model/uniform';

import type { UniformHoldingDTO } from '../../api/dto';
import type { StockCategory } from '../../model/uniform';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib/utils';

interface UniformItemCardProps {
  userId: number;
  category: StockCategory;
  holding?: UniformHoldingDTO;
}

/** 품목 하나. 종류와 사이즈를 버튼으로 골라 지급하고, 반납도 여기서 한다 */
const UniformItemCard = ({ userId, category, holding }: UniformItemCardProps) => {
  const dateId = useId();
  const { item, label, groups } = category;
  const today = format(new Date(), 'yyyy-MM-dd');
  const [mode, setMode] = useState<'view' | 'issue' | 'return'>('view');
  const [itemKey, setItemKey] = useState('');
  const [date, setDate] = useState('');

  const issueMutation = useIssueUniformMutation();
  const returnMutation = useReturnUniformMutation();
  const removeMutation = useRemoveUniformMutation();
  const isPending = [issueMutation, returnMutation, removeMutation].some((m) => m.isPending);
  const close = () => setMode('view');

  const openIssue = () => {
    const held = groups
      .flatMap(({ options }) => options)
      .find(({ style, size }) => style === holding?.style && size === holding?.size);
    setItemKey(held?.item_key ?? '');
    // 이미 받은 것은 적힌 날짜를 그대로 둔다 (모르면 비운다)
    setDate(holding ? (holding.issued_on ?? '') : today);
    setMode('issue');
  };

  const openReturn = () => {
    setDate(today);
    setMode('return');
  };

  const handleReturn = () => {
    if (holding?.issued_on && date < holding.issued_on) {
      toast.error('반납일은 지급일보다 빠를 수 없습니다.');
      return;
    }
    returnMutation.mutate({ userId, item, returnedOn: date }, { onSuccess: close });
  };

  const dateInput = (text: string) => (
    <div className="flex items-center gap-2">
      <label htmlFor={dateId} className="shrink-0 text-sm text-gray-700">
        {text}
      </label>
      <Input
        id={dateId}
        type="date"
        max={today}
        className="w-40"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
    </div>
  );

  return (
    <li className="space-y-3 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h4 className="w-12 shrink-0 text-sm text-gray-600">{label}</h4>
        <p className="min-w-0 flex-1 text-[15px]">
          {holding ? (
            <>
              <strong className="font-bold text-gray-900">{describeUniform(holding)}</strong>
              <span className="ml-2 text-sm text-gray-600">
                {holding.issued_on ? `${formatDate(holding.issued_on)} 지급` : '지급일 모름'}
              </span>
            </>
          ) : (
            <span className="text-gray-500">없음</span>
          )}
        </p>
        {mode === 'view' && (
          <div className="flex gap-2" role="group" aria-label={label}>
            {holding ? (
              <>
                <Button variant="outline" size="sm" onClick={openIssue}>
                  수정
                </Button>
                <Button variant="outline" size="sm" onClick={openReturn}>
                  반납
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={openIssue}>
                지급
              </Button>
            )}
          </div>
        )}
      </div>

      {mode === 'issue' && (
        <div className="space-y-3 rounded-lg bg-gray-50 p-3">
          {groups.map((group) => (
            <div key={group.name} className="flex flex-wrap items-center gap-2">
              {group.name && (
                <span className="w-14 shrink-0 text-sm font-medium text-gray-700">
                  {group.name}
                </span>
              )}
              <div
                role="group"
                aria-label={`${label} ${group.name}`.trim()}
                className="flex flex-wrap gap-1.5"
              >
                {group.options.map((option) => (
                  <button
                    key={option.item_key}
                    type="button"
                    aria-pressed={option.item_key === itemKey}
                    onClick={() => setItemKey(option.item_key)}
                    className={cn(
                      'min-w-16 cursor-pointer rounded-lg border px-2.5 py-1.5 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      option.item_key === itemKey
                        ? 'border-mega bg-mega text-white'
                        : 'border-gray-200 bg-white text-gray-900 hover:border-gray-300',
                    )}
                  >
                    <span className="block text-sm font-bold">{option.shortName}</span>
                    <span
                      className={cn(
                        'block text-xs tabular-nums',
                        option.item_key === itemKey
                          ? 'text-white'
                          : option.remaining > 0
                            ? 'text-gray-600'
                            : 'text-danger',
                      )}
                    >
                      남음 {option.remaining}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            {dateInput('지급일')}
            <div className="ml-auto flex gap-2">
              {holding && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-danger"
                  disabled={isPending}
                  onClick={() => removeMutation.mutate({ userId, item }, { onSuccess: close })}
                >
                  지급 기록 지우기
                </Button>
              )}
              <Button variant="outline" size="sm" disabled={isPending} onClick={close}>
                취소
              </Button>
              <Button
                size="sm"
                disabled={isPending || !itemKey}
                onClick={() =>
                  issueMutation.mutate(
                    { userId, data: { item_key: itemKey, issued_on: date || null } },
                    { onSuccess: close },
                  )
                }
              >
                {holding ? '저장' : '지급하기'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {mode === 'return' && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 p-3">
          {dateInput('반납일')}
          <div className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" disabled={isPending} onClick={close}>
              취소
            </Button>
            <Button size="sm" disabled={isPending || !date} onClick={handleReturn}>
              반납하기
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};

export default UniformItemCard;
