import { findDistributor, formatSettlement } from '../model/settlement';

import type { FilmDistributorDTO } from '../api/dto';

import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';

interface DistributorInfoProps {
  name: string;
  distributors: FilmDistributorDTO[];
}

/** 배급사 이름. 등록된 곳이면 눌러서 담당자와 계좌를 본다 */
const DistributorInfo = ({ name, distributors }: DistributorInfoProps) => {
  const distributor = findDistributor(distributors, name);
  if (!distributor) return <span>{name}</span>;

  const rows = [
    ['정산', formatSettlement(distributor.settlement, distributor.settlement_day)],
    ['담당자', distributor.manager],
    ['연락처', distributor.phone],
    ['이메일', distributor.email],
    ['계좌', `${distributor.bank} ${distributor.account_number}`.trim()],
  ];

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${distributor.name} 배급사 정보`}
        className="cursor-pointer rounded-sm underline decoration-gray-300 underline-offset-2 outline-none hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {distributor.name}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-4">
        <p className="mb-2 font-bold text-gray-900">{distributor.name}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-gray-600">{label}</dt>
              <dd className="break-anywhere whitespace-pre-line text-gray-900">{value || '-'}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
};

export default DistributorInfo;
