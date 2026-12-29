import FoundDetailDialog from './FoundDetailDialog';
import FoundFormDialog from './FoundFormDialog';
import ReportDetailDialog from './ReportDetailDialog';
import ReportFormDialog from './ReportFormDialog';

import type { FoundItemDTO, LostReportDTO } from '../api/dto';

export type LostFoundDialog =
  | { type: 'found-form' | 'found-detail'; found?: FoundItemDTO }
  | { type: 'report-form' | 'report-detail'; report?: LostReportDTO };

interface LostFoundDialogsProps {
  dialog: LostFoundDialog | null;
  onChange: (dialog: LostFoundDialog | null) => void;
}

/** 출퇴근 화면과 관리자 화면이 함께 쓰는 상세·수정 창 */
const LostFoundDialogs = ({ dialog, onChange }: LostFoundDialogsProps) => {
  const close = () => onChange(null);

  return (
    <>
      {dialog?.type === 'found-form' && <FoundFormDialog found={dialog.found} onClose={close} />}
      {dialog?.type === 'found-detail' && dialog.found && (
        <FoundDetailDialog
          found={dialog.found}
          onEdit={() => onChange({ type: 'found-form', found: dialog.found })}
          onClose={close}
        />
      )}
      {dialog?.type === 'report-form' && (
        <ReportFormDialog report={dialog.report} onClose={close} />
      )}
      {dialog?.type === 'report-detail' && dialog.report && (
        <ReportDetailDialog
          report={dialog.report}
          onEdit={() => onChange({ type: 'report-form', report: dialog.report })}
          onClose={close}
        />
      )}
    </>
  );
};

export default LostFoundDialogs;
