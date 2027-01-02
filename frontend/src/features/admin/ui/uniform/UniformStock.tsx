import { useState } from 'react';

import { useUpdateUniformStockMutation } from '../../api/queries';
import StandardCard from '../StandardCard';

import type { StockCategory } from '../../model/uniform';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib/utils';

const MAX_QUANTITY = 9999;

/** 재고. 여러 칸을 고친 뒤 한 번에 저장한다 */
const UniformStock = ({ categories }: { categories: StockCategory[] }) => {
  /** 고친 칸만 담는다 */
  const [draft, setDraft] = useState<Record<string, string>>({});
  const mutation = useUpdateUniformStockMutation();

  const options = categories.flatMap(({ groups }) => groups.flatMap((group) => group.options));
  const changed = options.filter(
    ({ item_key, quantity }) =>
      item_key in draft && draft[item_key] !== '' && Number(draft[item_key]) !== quantity,
  );

  const handleSave = () =>
    mutation.mutate(
      changed.map(({ item_key }) => ({ item_key, quantity: Number(draft[item_key]) })),
      { onSuccess: () => setDraft({}) },
    );

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-white py-2">
        <p className="text-sm text-gray-600">
          지급한 것까지 포함한 <strong className="text-gray-900">전체 수량</strong>을 입력하세요.
          남은 수량은 자동으로 계산됩니다.
        </p>
        <div className="flex gap-2">
          {changed.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={mutation.isPending}
              onClick={() => setDraft({})}
            >
              되돌리기
            </Button>
          )}
          <Button
            size="sm"
            disabled={changed.length === 0 || mutation.isPending}
            onClick={handleSave}
          >
            {changed.length > 0 ? `${changed.length}개 저장` : '저장'}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        {categories.map(({ item, label, groups }) => (
          <StandardCard key={item} title={label}>
            <div className="space-y-4">
              {groups.map((group) => (
                <div key={group.name} className="space-y-1.5">
                  {group.name && (
                    <h4 className="text-sm font-semibold text-gray-700">{group.name}</h4>
                  )}
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                    {group.options.map(({ item_key, variant, shortName, quantity, issued }) => {
                      const value = draft[item_key] ?? String(quantity);
                      const isChanged = changed.some((option) => option.item_key === item_key);
                      const remaining = Number(value) - issued;
                      return (
                        <li
                          key={item_key}
                          className={cn(
                            'rounded-lg border p-2 text-center',
                            isChanged ? 'border-mega bg-mega-soft' : 'border-gray-200',
                          )}
                        >
                          <label htmlFor={item_key} className="text-sm font-bold text-gray-900">
                            <span className="sr-only">
                              {label} {variant.slice(0, -shortName.length)}
                            </span>
                            {shortName}
                          </label>
                          <Input
                            id={item_key}
                            type="text"
                            inputMode="numeric"
                            className="my-1 h-9 bg-white px-1 text-center tabular-nums"
                            value={value}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, '');
                              setDraft({
                                ...draft,
                                [item_key]:
                                  digits && String(Math.min(Number(digits), MAX_QUANTITY)),
                              });
                            }}
                          />
                          <p
                            className={cn(
                              'text-xs tabular-nums',
                              remaining < 0 ? 'text-danger' : 'text-gray-600',
                            )}
                          >
                            남음 {remaining}
                            {issued > 0 && <span className="block">지급 {issued}</span>}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </StandardCard>
        ))}
      </div>
    </div>
  );
};

export default UniformStock;
