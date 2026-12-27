import { useState } from 'react';

import { useCreateResignationMutation } from '../api/queries';

import Field from './Field';

import type { ContractLinkDTO, EmployeeOptionDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Spinner } from '@/shared/components/ui/spinner';

interface ResignationDialogProps {
  employees: EmployeeOptionDTO[];
  onCreated: (link: ContractLinkDTO) => void;
  onClose: () => void;
}

const ResignationDialog = ({ employees, onCreated, onClose }: ResignationDialogProps) => {
  const [userId, setUserId] = useState('');
  const createMutation = useCreateResignationMutation();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>사직서 링크 만들기</DialogTitle>
          <DialogDescription>
            마지막 근무일과 사직 사유는 받는 사람이 직접 입력하고 서명합니다.
          </DialogDescription>
        </DialogHeader>
        <Field id="resign-employee" label="받는 사람">
          <Select value={userId} onValueChange={setUserId}>
            <SelectTrigger id="resign-employee" className="w-full">
              <SelectValue placeholder="직원 선택" />
            </SelectTrigger>
            <SelectContent>
              {employees.map(({ id, name, position }) => (
                <SelectItem key={id} value={String(id)}>
                  {name} · {position}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
          <Button
            disabled={!userId || createMutation.isPending}
            onClick={() => createMutation.mutate(Number(userId), { onSuccess: onCreated })}
          >
            {createMutation.isPending ? <Spinner className="size-4" /> : '링크 만들기'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ResignationDialog;
