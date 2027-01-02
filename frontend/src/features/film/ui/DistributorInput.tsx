import type { FilmDistributorDTO } from '../api/dto';

import { Input } from '@/shared/components/ui/input';

interface DistributorInputProps {
  id: string;
  value: string;
  distributors: FilmDistributorDTO[];
  onChange: (value: string) => void;
}

/** 등록된 배급사를 검색해 고르거나 직접 적는다 */
const DistributorInput = ({ id, value, distributors, onChange }: DistributorInputProps) => (
  <>
    <Input
      id={id}
      list={`${id}-list`}
      maxLength={100}
      autoComplete="off"
      placeholder="이름을 입력해 찾기"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
    <datalist id={`${id}-list`}>
      {distributors.map(({ name }) => (
        <option key={name} value={name} />
      ))}
    </datalist>
  </>
);

export default DistributorInput;
