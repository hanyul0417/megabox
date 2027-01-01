import { Plus } from 'lucide-react';

import { useRecommendationsQuery } from '../api/queries';
import { formatBoxes } from '../model/boxLine';
import { formatNumber } from '../model/number';
import { STICKY_VENDOR } from '../model/sticky';

import type { RecommendedItemDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

interface OrderRecommendationsProps {
  /** 한 업체의 추천 품목으로 발주 창을 연다 */
  onOrder: (items: RecommendedItemDTO[]) => void;
}

/** 최소 수량보다 적은 품목을 업체별로 모아 보여준다 */
const OrderRecommendations = ({ onOrder }: OrderRecommendationsProps) => {
  const { data } = useRecommendationsQuery();
  if (!data) return null;

  if (data.items.length === 0) {
    return (
      <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600">
        {data.configured === 0
          ? '재고 메뉴에서 품목의 최소 수량을 정하면, 부족할 때 여기서 발주할 박스 수를 알려 줍니다.'
          : '최소 수량보다 부족한 품목이 없습니다.'}
      </p>
    );
  }

  const vendors = [...new Set(data.items.map(({ vendor_id }) => vendor_id))].map((id) =>
    data.items.filter(({ vendor_id }) => vendor_id === id),
  );

  return (
    <section className="overflow-clip rounded-xl border border-gray-200">
      <div className="border-b border-gray-200 bg-mega-soft px-4 py-3">
        <h3 className="text-sm font-bold text-gray-900">발주 추천</h3>
        {!data.has_sales && (
          <p className="mt-1 text-xs text-gray-600">
            이번 달 판매수량을 아직 넣지 않아 재고가 실제보다 많게 계산될 수 있습니다.
          </p>
        )}
      </div>
      <ul className="divide-y divide-gray-200">
        {vendors.map((items) => (
          <li key={items[0].vendor_id} className="px-4 pb-3">
            <div
              className={cn(
                STICKY_VENDOR,
                '-mx-4 flex items-center justify-between gap-3 bg-white px-4 pt-3 pb-1',
              )}
            >
              <span className="text-sm font-bold text-gray-900">{items[0].vendor_name}</span>
              <Button variant="outline" size="sm" onClick={() => onOrder(items)}>
                <Plus className="size-4" />
                발주하기
              </Button>
            </div>
            <ul className="text-sm">
              {items.map((item) => (
                <li key={item.item_id} className="flex flex-wrap items-center gap-x-4 py-1.5">
                  <span className="min-w-0 flex-1 basis-44 font-semibold text-gray-900">
                    {item.name} {item.capacity}
                  </span>
                  <span className="text-gray-600 tabular-nums">
                    재고 {formatNumber(item.stock)}
                    {item.incoming > 0 && ` + 입고 예정 ${formatNumber(item.incoming)}`} / 최소{' '}
                    {formatNumber(item.min_quantity)}
                    {item.unit}
                  </span>
                  <span className="font-bold text-mega tabular-nums sm:w-40 sm:text-right">
                    {formatBoxes(item.boxes, item.pack_size, item.unit)}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default OrderRecommendations;
