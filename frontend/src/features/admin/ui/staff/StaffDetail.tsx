import { parseISO } from 'date-fns';
import { Bell, Trash2 } from 'lucide-react';

import { formatTenure, getHealthCertWarning } from '../../model/staff';
import {
  CONTACT_FIELDS,
  PASSWORD_FIELD,
  PROFILE_FIELDS,
  WORK_FIELDS,
} from '../../model/staffField';

import FixedDayoffCard from './FixedDayoffCard';
import InfoCard from './InfoCard';
import StaffAvatar from './StaffAvatar';

import type { AdminUserDTO } from '../../api/dto';

import { Button } from '@/shared/components/ui/button';

interface StaffDetailProps {
  user: AdminUserDTO;
  /** 없으면 알림을 보낼 수 없는 직원 */
  onNotify?: () => void;
  onDelete: () => void;
}

const StaffDetail = ({ user, onNotify, onDelete }: StaffDetailProps) => {
  const today = new Date();
  const healthCertWarning = user.is_active
    ? getHealthCertWarning(user.health_cert_expire, today)
    : null;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <StaffAvatar user={user} />
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold text-gray-900">
            {user.name} <span className="text-base font-normal text-gray-600">{user.position}</span>
          </h3>
          <p className="text-sm text-gray-600">
            {user.username}
            {user.hire_date &&
              ` · 근속 ${formatTenure(
                user.hire_date,
                user.is_active || !user.retire_date ? today : parseISO(user.retire_date),
              )}`}
            {!user.is_active && ' · 퇴사'}
            {user.status === 'suspended' && ' · 계정 정지'}
          </p>
        </div>
        <div className="flex gap-2">
          {onNotify && (
            <Button variant="outline" size="sm" onClick={onNotify}>
              <Bell className="size-4" />
              알림 보내기
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onDelete} className="text-danger">
            <Trash2 className="size-4" />
            직원 삭제
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-4 2xl:grid-cols-2">
        <InfoCard title="인적사항" user={user} fields={PROFILE_FIELDS} />
        <InfoCard title="연락처·계좌" user={user} fields={CONTACT_FIELDS} />
        <InfoCard
          title="근무·급여"
          user={user}
          fields={WORK_FIELDS}
          warnings={{
            ...(healthCertWarning && {
              health_cert_expire: healthCertWarning.replace('보건증 ', ''),
            }),
            ...(user.is_active &&
              user.position !== '관리자' &&
              !user.employment_reported && { employment_reported: '신고 필요' }),
          }}
          className="2xl:col-span-2"
        />
        {user.position !== '관리자' && (
          <div className="2xl:col-span-2">
            <FixedDayoffCard user={user} />
          </div>
        )}
        <InfoCard
          title="비밀번호"
          user={user}
          fields={[
            {
              ...PASSWORD_FIELD,
              label: '새 비밀번호',
              emptyText: '직원이 잊었을 때 새로 정합니다',
            },
          ]}
          className="2xl:col-span-2"
        />
      </div>
    </div>
  );
};

export default StaffDetail;
