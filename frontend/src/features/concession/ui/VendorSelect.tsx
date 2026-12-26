import type { VendorDTO } from '../api/dto';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';

const ALL = 'all';

interface VendorSelectProps {
  vendors: VendorDTO[];
  value: number | null;
  onChange: (vendorId: number | null) => void;
  /** '전체 업체' 를 고를 수 있게 한다 (값은 null) */
  allowAll?: boolean;
  id?: string;
  className?: string;
}

const VendorSelect = ({
  vendors,
  value,
  onChange,
  allowAll = false,
  id,
  className,
}: VendorSelectProps) => (
  <Select
    value={value === null ? (allowAll ? ALL : '') : String(value)}
    onValueChange={(next) => onChange(next === ALL ? null : Number(next))}
  >
    <SelectTrigger id={id} aria-label="업체" className={className}>
      <SelectValue placeholder="업체 선택" />
    </SelectTrigger>
    <SelectContent position="popper" className="max-h-72">
      {allowAll && <SelectItem value={ALL}>전체 업체</SelectItem>}
      {vendors.map((vendor) => (
        <SelectItem key={vendor.id} value={String(vendor.id)}>
          {vendor.name}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export default VendorSelect;
