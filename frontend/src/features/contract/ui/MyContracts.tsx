import { useDownloadContractMutation, useMyContractsQuery } from '../api/queries';
import {
  formatDateTime,
  formatPeriod,
  getKindLabel,
  getPdfName,
  IS_CONTRACT_AVAILABLE,
} from '../model/contract';

import { Button } from '@/shared/components/ui/button';

/** 마이페이지 > 내가 서명한 근로계약서와 사직서 (없으면 표시하지 않는다) */
const MyContracts = () => {
  const { data: contracts = [] } = useMyContractsQuery(IS_CONTRACT_AVAILABLE);
  const downloadMutation = useDownloadContractMutation();

  return contracts.map((contract) => (
    <div key={contract.id} className="flex items-center justify-between gap-3 py-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900">{getKindLabel(contract.kind)}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {contract.kind === 'resign'
            ? `${formatDateTime(contract.signed_at).slice(0, 10)} 제출`
            : formatPeriod(contract)}
        </p>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="shrink-0"
        disabled={downloadMutation.isPending}
        onClick={() =>
          downloadMutation.mutate({ id: contract.id, filename: getPdfName(contract), mine: true })
        }
      >
        PDF 받기
      </Button>
    </div>
  ));
};

export default MyContracts;
