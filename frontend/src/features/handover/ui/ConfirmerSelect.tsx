import type { HandoverAdminDTO } from '../api/dto';

import { Checkbox } from '@/shared/components/ui/checkbox';

/** 'all' 은 본인을 뺀 전체, 빈 배열은 미설정 */
export type Confirmers = 'all' | number[];

const rowCls =
  'relative flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm text-gray-900 hover:bg-gray-50';

interface ConfirmerSelectProps {
  admins: HandoverAdminDTO[];
  myId: number | undefined;
  value: Confirmers;
  onChange: (value: Confirmers) => void;
}

/** 확인할 사람 선택 — 관리자가 많아지면 목록만 스크롤된다 */
const ConfirmerSelect = ({ admins, myId, value, onChange }: ConfirmerSelectProps) => {
  const isAll = value === 'all';
  const selectedIds = isAll ? admins.map(({ id }) => id).filter((id) => id !== myId) : value;

  const toggle = (id: number) =>
    onChange(
      selectedIds.includes(id) ? selectedIds.filter((other) => other !== id) : [...selectedIds, id],
    );

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <label className={`${rowCls} border-b border-gray-200 font-medium`}>
        <Checkbox checked={isAll} onCheckedChange={() => onChange(isAll ? [] : 'all')} />
        전체 (본인 제외)
        <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
          {selectedIds.length}명 선택
        </span>
      </label>
      <div className="max-h-44 overflow-y-auto overscroll-contain py-1">
        {admins.map(({ id, name }) => (
          <label key={id} className={rowCls}>
            <Checkbox checked={selectedIds.includes(id)} onCheckedChange={() => toggle(id)} />
            <span className="min-w-0 truncate">
              {name}
              {id === myId && ' (나)'}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
};

export default ConfirmerSelect;
