import { useContractSignaturesQuery } from '../api/queries';
import { formatDateTime, getDocumentName } from '../model/contract';

import DocumentView from './DocumentView';

import type { ContractDTO } from '../api/dto';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import QueryState from '@/shared/components/ui/QueryState';

interface SignatureProps {
  label: string;
  name: string;
  image?: string | null;
}

const Signature = ({ label, name, image }: SignatureProps) => (
  <div className="flex min-w-0 flex-col items-center gap-2 p-4 text-center">
    <p className="text-sm text-gray-500">{label}</p>
    <p className="text-[15px] font-semibold text-gray-900">{name}</p>
    <div className="flex h-24 w-full items-center justify-center">
      {image ? (
        <img src={image} alt={`${name} 서명`} className="max-h-full max-w-full object-contain" />
      ) : (
        <span className="text-sm text-gray-500">서명 전</span>
      )}
    </div>
  </div>
);

interface ContractViewDialogProps {
  contract: ContractDTO;
  onClose: () => void;
}

/** 내려받지 않고 계약서 내용과 서명을 본다 */
const ContractViewDialog = ({ contract, onClose }: ContractViewDialogProps) => {
  const signaturesQuery = useContractSignaturesQuery(contract.id);
  const { document, name, signed_at: signedAt } = contract;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {name}님 {getDocumentName(contract.kind)}
          </DialogTitle>
          <DialogDescription>
            {signedAt ? `${formatDateTime(signedAt)} 서명 완료` : '아직 서명하지 않았습니다.'}
          </DialogDescription>
        </DialogHeader>
        <DocumentView document={document} />
        <QueryState query={signaturesQuery}>
          <div className="flex divide-x divide-gray-200 rounded-xl border border-gray-200 *:flex-1">
            {contract.kind !== 'resign' && (
              <Signature
                label="사업주"
                name={`대표자 ${document.company.ceo}`}
                image={signaturesQuery.data?.seal}
              />
            )}
            <Signature label="근로자" name={name} image={signaturesQuery.data?.signature} />
          </div>
        </QueryState>
      </DialogContent>
    </Dialog>
  );
};

export default ContractViewDialog;
