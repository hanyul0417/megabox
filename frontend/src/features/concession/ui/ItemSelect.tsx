import type { StockItemDTO } from '../api/dto';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { cn } from '@/shared/lib/utils';

interface ItemSelectProps {
  items: StockItemDTO[];
  value: number | null;
  onChange: (item: StockItemDTO) => void;
  /** 이미 고른 품목은 목록에서 뺀다 */
  excludedIds?: (number | null)[];
  className?: string;
}

const ItemSelect = ({ items, value, onChange, excludedIds = [], className }: ItemSelectProps) => (
  <Select
    value={value === null ? '' : String(value)}
    onValueChange={(id) => {
      const item = items.find((candidate) => String(candidate.id) === id);
      if (item) onChange(item);
    }}
  >
    <SelectTrigger aria-label="재고 품목" className={cn('w-full', className)}>
      <SelectValue placeholder="재고 품목 선택" />
    </SelectTrigger>
    <SelectContent position="popper" className="max-h-72">
      {items
        .filter((item) => item.id === value || !excludedIds.includes(item.id))
        .map((item) => (
          <SelectItem key={item.id} value={String(item.id)}>
            {item.name} ({item.vendor_name})
          </SelectItem>
        ))}
    </SelectContent>
  </Select>
);

export default ItemSelect;
