import { useState } from 'react';

import { useCancelUniformReturnMutation, useUniformsQuery } from '../../api/queries';
import { describeUniform, formatDate } from '../../model/uniform';
import PersonList from '../PersonList';

import UniformItemCard from './UniformItemCard';

import type { StockCategory } from '../../model/uniform';

import { Button } from '@/shared/components/ui/button';
import QueryState from '@/shared/components/ui/QueryState';

/** 직원별 지급 현황 */
const UniformStaff = ({ categories }: { categories: StockCategory[] }) => {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const query = useUniformsQuery();
  const cancelMutation = useCancelUniformReturnMutation();

  const staff = query.data ?? [];
  // 퇴사자는 아직 반납하지 않은 사람만 내려오므로 먼저 보이게 둔다
  const people = [...staff].sort((a, b) => Number(a.is_active) - Number(b.is_active));
  const selected =
    people.find(({ user_id }) => user_id === selectedId) ??
    people.find(({ is_active }) => is_active) ??
    people[0];
  const unreturned = staff.filter(({ is_active }) => !is_active).length;

  return (
    <QueryState query={query}>
      {!selected ? (
        <p className="rounded-xl border border-gray-200 py-16 text-center text-sm text-gray-600">
          유니폼을 지급할 크루와 리더가 없습니다.
        </p>
      ) : (
        <div className="space-y-4">
          {unreturned > 0 && (
            <p className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-gray-900">
              퇴사했지만 유니폼을 반납하지 않은 직원이 <strong>{unreturned}명</strong> 있습니다.
              돌려받았다면 반납을 눌러 주세요.
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-[264px_minmax(0,1fr)]">
            <PersonList
              people={people.map(({ user_id, name, position, is_active, holdings }) => ({
                id: user_id,
                name,
                position: is_active ? position : '퇴사',
                note: is_active ? (
                  `${holdings.length}개`
                ) : (
                  <span className="font-medium text-danger">미반납 {holdings.length}개</span>
                ),
              }))}
              selectedId={selected.user_id}
              onSelect={setSelectedId}
            />
            <div className="min-w-0 space-y-4">
              <h3 className="text-xl font-bold text-gray-900">
                {selected.name}{' '}
                <span className="text-base font-normal text-gray-600">
                  {selected.is_active ? selected.position : '퇴사'}
                </span>
              </h3>
              <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                {categories.map((category) => (
                  <UniformItemCard
                    key={`${selected.user_id}-${category.item}`}
                    userId={selected.user_id}
                    category={category}
                    holding={selected.holdings.find(({ item }) => item === category.item)}
                  />
                ))}
              </ul>

              {selected.returns.length > 0 && (
                <section aria-label="반납 기록">
                  <h4 className="mb-2 text-base font-bold text-gray-900">반납 기록</h4>
                  <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                    {selected.returns.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm"
                      >
                        <span className="w-12 shrink-0 text-gray-600">{item.label}</span>
                        <span className="font-semibold text-gray-900">{describeUniform(item)}</span>
                        <span className="min-w-0 flex-1 text-gray-600 tabular-nums">
                          {item.issued_on && `${formatDate(item.issued_on)} 지급 · `}
                          {formatDate(item.returned_on)} 반납
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate(item.id)}
                        >
                          반납 취소
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </QueryState>
  );
};

export default UniformStaff;
