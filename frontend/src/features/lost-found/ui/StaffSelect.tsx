import { useStaffQuery } from '../api/queries';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';

interface StaffSelectProps {
  id: string;
  value: number | null;
  onChange: (id: number) => void;
  placeholder?: string;
}

/** 관리자·리더·크루 중에서 고른다 (미화 제외) */
const StaffSelect = ({
  id,
  value,
  onChange,
  placeholder = '직원을 선택하세요',
}: StaffSelectProps) => {
  const { data: staff = [], isError } = useStaffQuery();

  return (
    <Select value={value === null ? '' : String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger id={id} className="w-full" disabled={staff.length === 0}>
        <SelectValue placeholder={isError ? '직원 목록을 불러오지 못했습니다' : placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {staff.map(({ id: staffId, name, position }) => (
          <SelectItem key={staffId} value={String(staffId)} className="min-h-10">
            {name} <span className="text-gray-500">{position}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export default StaffSelect;
