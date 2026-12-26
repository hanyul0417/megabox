import { useState } from 'react';

import { formatNumber, parseNumberText } from '../model/number';

import NumberInput from './NumberInput';

import { cn } from '@/shared/lib/utils';

interface NumberCellProps {
  label: string;
  value: number | null;
  /** 직접 입력하지 않았을 때 흐리게 보여줄 자동 계산값 */
  autoValue?: number | null;
  decimals: number;
  /** Enter 를 누르면 같은 column 의 다음 줄로 이동한다 */
  column: string;
  onSave: (value: number | null) => Promise<unknown>;
  className?: string;
}

/** 표 안에서 바로 고치는 숫자 칸. 칸을 벗어나거나 Enter 를 누르면 저장한다 */
const NumberCell = ({
  label,
  value,
  autoValue,
  decimals,
  column,
  onSave,
  className,
}: NumberCellProps) => {
  // null 이면 저장된 값을 그대로 보여준다
  const [draft, setDraft] = useState<string | null>(null);

  const save = () => {
    if (draft === null) return;
    const next = parseNumberText(draft);
    if (next === value) {
      setDraft(null);
      return;
    }
    // 저장이 끝날 때까지 입력값을 유지하고, 그 사이 다시 입력했으면 새 입력을 지우지 않는다.
    // 실패하면 저장된 값으로 되돌아간다 (알림은 mutation 에서 띄운다)
    const finish = () => setDraft((current) => (current === draft ? null : current));
    onSave(next).then(finish, finish);
  };

  return (
    <NumberInput
      aria-label={label}
      data-column={column}
      decimals={decimals}
      className={cn('ml-auto h-9 w-24 px-2', className)}
      value={draft ?? (value === null ? '' : formatNumber(value))}
      placeholder={autoValue == null ? '-' : formatNumber(autoValue)}
      onChange={setDraft}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setDraft(null);
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
        const cells = [
          ...(e.currentTarget
            .closest('table')
            ?.querySelectorAll<HTMLInputElement>(`[data-column="${column}"]`) ?? []),
        ];
        const next = cells[cells.indexOf(e.currentTarget) + 1];
        if (next) next.focus();
        else e.currentTarget.blur();
      }}
    />
  );
};

export default NumberCell;
