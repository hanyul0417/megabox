import { Bell, Coins, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  useAdminUsersQuery,
  useBroadcastContactsQuery,
  useBulkUpdateWageMutation,
  useCurrentDefaultWageQuery,
  useDeleteAdminUserMutation,
  useDeletedUsersQuery,
} from '../../api/queries';
import { getStaffWarnings, splitStaff } from '../../model/staff';
import PersonList from '../PersonList';

import AddStaffDialog from './AddStaffDialog';
import BroadcastDialog from './BroadcastDialog';
import BulkWageModal from './BulkWageModal';
import DeletedUsersPanel from './DeletedUsersPanel';
import DeleteWithPasswordDialog from './DeleteWithPasswordDialog';
import StaffDetail from './StaffDetail';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import QueryState from '@/shared/components/ui/QueryState';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

type View = 'working' | 'left' | 'deleted';
type OpenDialog = { type: 'add' | 'wage' | 'delete' } | { type: 'notify'; userId?: number };

const StaffManagement = () => {
  const [view, setView] = useState<View>('working');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setDialog(null);

  const usersQuery = useAdminUsersQuery();
  const { data: deleted } = useDeletedUsersQuery();
  const { data: defaultWage } = useCurrentDefaultWageQuery();
  const { data: contacts = [] } = useBroadcastContactsQuery();
  const deleteMutation = useDeleteAdminUserMutation();
  const wageMutation = useBulkUpdateWageMutation();

  const staff = splitStaff(usersQuery.data ?? []);
  const people = view === 'deleted' ? [] : staff[view];
  // 재직 상태를 바꿔 목록에서 빠져도 보던 직원은 그대로 보여준다
  const selected =
    [...staff.working, ...staff.left].find(({ id }) => id === selectedId) ?? people[0];
  const today = new Date();

  const changeView = (next: View) => {
    setView(next);
    setSelectedId(null);
  };

  const handleDelete = (adminPassword: string, deleteReason?: string) => {
    if (!selected) return;
    deleteMutation.mutate(
      {
        memberId: selected.id,
        data: { admin_password: adminPassword, delete_reason: deleteReason },
      },
      {
        onSuccess: () => {
          toast.success(`${selected.name}님을 삭제했습니다. 삭제됨에서 복구할 수 있습니다.`);
          setSelectedId(null);
          closeDialog();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  };

  const handleBulkWage = (zeroOnly: boolean) => {
    if (!defaultWage) return;
    wageMutation.mutate(
      { wage: defaultWage.wage, zero_only: zeroOnly },
      {
        onSuccess: ({ updated_count }) => {
          toast.success(
            `${updated_count}명의 시급을 ${defaultWage.wage.toLocaleString()}원으로 바꿨습니다.`,
          );
          closeDialog();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          aria-label="직원 구분"
          className="w-full sm:w-96"
          items={[
            { key: 'working', label: '재직', count: staff.working.length, countTone: 'neutral' },
            { key: 'left', label: '퇴사', count: staff.left.length, countTone: 'neutral' },
            { key: 'deleted', label: '삭제됨', count: deleted?.total, countTone: 'neutral' },
          ]}
          value={view}
          onChange={changeView}
        />
        <div className="flex w-full flex-wrap gap-2 *:flex-1 sm:w-auto sm:*:flex-none">
          <Button variant="outline" onClick={() => setDialog({ type: 'notify' })}>
            <Bell className="size-4" />
            전체 알림
          </Button>
          {defaultWage && (
            <Button variant="outline" onClick={() => setDialog({ type: 'wage' })}>
              <Coins className="size-4" />
              시급 일괄 적용
            </Button>
          )}
          <Button onClick={() => setDialog({ type: 'add' })}>
            <Plus className="size-4" />
            직원 추가
          </Button>
        </div>
      </div>

      {view === 'deleted' ? (
        <DeletedUsersPanel />
      ) : (
        <QueryState query={usersQuery}>
          {selected ? (
            <div className="grid gap-4 lg:grid-cols-[264px_minmax(0,1fr)]">
              <PersonList
                key={view}
                people={people.map((user) => {
                  const warnings = getStaffWarnings(user, today);
                  return {
                    ...user,
                    note: warnings.length > 0 && (
                      <span className="font-medium text-danger">
                        {warnings[0]}
                        {warnings.length > 1 && ` 외 ${warnings.length - 1}`}
                      </span>
                    ),
                  };
                })}
                selectedId={selected.id}
                onSelect={setSelectedId}
              />
              <StaffDetail
                key={selected.id}
                user={selected}
                onNotify={
                  contacts.some(({ id }) => id === selected.id)
                    ? () => setDialog({ type: 'notify', userId: selected.id })
                    : undefined
                }
                onDelete={() => {
                  setSelectedId(selected.id);
                  setDialog({ type: 'delete' });
                }}
              />
            </div>
          ) : (
            <p className="rounded-xl border border-gray-200 py-16 text-center text-sm text-gray-600">
              {view === 'working' ? '재직 중인 직원이 없습니다.' : '퇴사한 직원이 없습니다.'}
            </p>
          )}
        </QueryState>
      )}

      {dialog?.type === 'add' && (
        <AddStaffDialog
          onCreated={(id) => {
            setView('working');
            setSelectedId(id);
            closeDialog();
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'notify' && (
        <BroadcastDialog userId={dialog.userId} onClose={closeDialog} />
      )}
      {defaultWage && (
        <BulkWageModal
          open={dialog?.type === 'wage'}
          onClose={closeDialog}
          onConfirm={handleBulkWage}
          defaultWage={defaultWage}
          isPending={wageMutation.isPending}
        />
      )}
      <DeleteWithPasswordDialog
        open={dialog?.type === 'delete'}
        user={selected ?? null}
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={closeDialog}
      />
    </div>
  );
};

export default StaffManagement;
