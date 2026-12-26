import { calculateBoxLine } from '../model/boxLine';
import { formatNumber, PRICE_DECIMALS, QUANTITY_DECIMALS } from '../model/number';

import NumberInput from './NumberInput';

import type { BoxLine, BoxLineEdit } from '../model/boxLine';
import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/utils';

const GRID = 'sm:grid-cols-[minmax(0,1fr)_84px_96px_112px_132px]';

interface BoxLineListProps<T extends BoxLine> {
  lines: T[];
  onChange: (key: number, edit: BoxLineEdit) => void;
  /** 줄 아래에 덧붙일 내용 */
  renderExtra?: (line: T) => ReactNode;
}

/** 품목마다 박스 수, 박스당 수량, 박스 단가를 넣고 환산 결과를 보여준다 */
const BoxLineList = <T extends BoxLine>({ lines, onChange, renderExtra }: BoxLineListProps<T>) => (
  <div>
    <div
      aria-hidden
      className={cn(
        'hidden gap-2 border-b border-gray-200 pb-2 text-right text-xs font-semibold text-gray-600 sm:grid',
        GRID,
      )}
    >
      <span className="text-left">품목</span>
      <span>박스 수</span>
      <span>박스당 수량</span>
      <span>박스 단가</span>
      <span>환산</span>
    </div>
    <ul className="divide-y divide-gray-100">
      {lines.map((line) => {
        const { units, piecePrice, amount } = calculateBoxLine(line);
        const fields = [
          { label: '박스 수', field: 'quantity', decimals: QUANTITY_DECIMALS },
          { label: '박스당 수량', field: 'packSize', decimals: QUANTITY_DECIMALS },
          { label: '박스 단가', field: 'price', decimals: PRICE_DECIMALS },
        ] as const;

        return (
          <li key={line.key} className="py-2.5">
            <div className={cn('grid grid-cols-3 items-center gap-2', GRID)}>
              <span className="break-anywhere col-span-3 text-sm font-semibold text-gray-900 sm:col-span-1">
                {line.name}
              </span>
              {fields.map(({ label, field, decimals }) => (
                <label key={field} className="space-y-1">
                  <span aria-hidden className="block text-xs text-gray-500 sm:hidden">
                    {label}
                  </span>
                  <NumberInput
                    aria-label={`${line.name} ${label}`}
                    decimals={decimals}
                    className="px-2"
                    placeholder={field === 'quantity' ? '0' : undefined}
                    value={line[field]}
                    onChange={(value) => onChange(line.key, { [field]: value })}
                  />
                </label>
              ))}
              <span className="col-span-3 text-right text-xs text-gray-500 tabular-nums sm:col-span-1">
                {units > 0 && (
                  <>
                    <strong className="text-sm text-gray-900">
                      {formatNumber(units)}
                      {line.unit}
                    </strong>
                    {piecePrice !== null && (
                      <span className="ml-1.5 sm:ml-0 sm:block">
                        개당 {formatNumber(Math.round(piecePrice * 100) / 100)}원 ·{' '}
                        {formatNumber(amount)}원
                      </span>
                    )}
                  </>
                )}
              </span>
            </div>
            {renderExtra?.(line)}
          </li>
        );
      })}
    </ul>
  </div>
);

export default BoxLineList;
