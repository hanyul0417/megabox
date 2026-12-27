import { useState } from 'react';

import { useDeleteLostReportMutation, useResolveLostReportMutation } from '../api/queries';
import { formatDateTime } from '../model/format';

import DetailList from './DetailList';

import type { LostReportDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';

interface ReportDetailDialogProps {
  report: LostReportDTO;
  onEdit: () => void;
  onClose: () => void;
}

const ReportDetailDialog = ({ report, onEdit, onClose }: ReportDetailDialogProps) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const resolveMutation = useResolveLostReportMutation();
  const deleteMutation = useDeleteLostReportMutation();
  const isResolved = report.resolved_at !== null;

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="break-anywhere pr-8">{report.item}</DialogTitle>
            <DialogDescription>
              {isResolved ? '처리가 끝난 접수입니다.' : '고객이 찾고 있는 물건입니다.'}
            </DialogDescription>
          </DialogHeader>
          <DetailList
            rows={[
              ['분실 날짜', formatDateTime(report.lost_date)],
              ['분실 장소', report.place],
              ['고객명', report.customer_name],
              ['연락처', report.phone],
              ['상세 설명', report.detail],
              ...(report.resolved_at
                ? ([['처리 시각', formatDateTime(report.resolved_at)]] as const)
                : []),
            ]}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              className="text-danger hover:bg-danger-bg hover:text-danger"
              onClick={() => setIsDeleting(true)}
            >
              삭제
            </Button>
            <Button variant="outline" onClick={onEdit}>
              수정
            </Button>
            <Button
              variant={isResolved ? 'outline' : 'default'}
              disabled={resolveMutation.isPending}
              onClick={() =>
                resolveMutation.mutate(
                  { id: report.id, resolved: !isResolved },
                  { onSuccess: onClose },
                )
              }
            >
              {isResolved ? '찾는 중으로 되돌리기' : '처리 완료'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={isDeleting}
        title="분실 접수를 삭제하시겠습니까?"
        description="고객 정보와 접수 내용이 삭제되며 되돌릴 수 없습니다."
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(report.id, { onSuccess: onClose })}
        onCancel={() => setIsDeleting(false)}
      />
    </>
  );
};

export default ReportDetailDialog;
