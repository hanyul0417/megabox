import { Ban, Download, Eye, History, Link2, Plus, Stamp, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  useCancelContractMutation,
  useContractOptionsQuery,
  useContractsQuery,
  useDeleteContractMutation,
  useDownloadContractMutation,
  useReissueLinkMutation,
  useSealQuery,
} from '../api/queries';
import {
  formatDateTime,
  formatPeriod,
  getKindLabel,
  getPdfName,
  IS_CONTRACT_AVAILABLE,
  STATUS,
} from '../model/contract';

import ContractDialog from './ContractDialog';
import ContractViewDialog from './ContractViewDialog';
import LinkDialog from './LinkDialog';
import ResignationDialog from './ResignationDialog';
import SealDialog from './SealDialog';
import SignRecordDialog from './SignRecordDialog';

import type { ContractDTO, ContractLinkDTO } from '../api/dto';

import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

type OpenDialog =
  | { type: 'create' | 'seal' }
  | { type: 'link'; link: ContractLinkDTO }
  | { type: 'view' | 'reissue' | 'cancel' | 'delete' | 'record'; contract: ContractDTO };

/** 상태 아래에 보여주는 시각 */
const getStatusTime = ({ status, signed_at, opened_at, expires_at }: ContractDTO) => {
  if (status === 'signed' && signed_at) return formatDateTime(signed_at);
  if (status === 'opened' && opened_at) return `${formatDateTime(opened_at)} 열람`;
  if (status === 'waiting') return `${formatDateTime(expires_at)} 만료`;
  return null;
};

interface ContractManagementProps {
  /** 근로계약서 대신 사직서를 다룬다 */
  isResignation?: boolean;
}

/** 사직서에 적힌 마지막 근무일 (제출 전이면 -) */
const getLastWorkDate = ({ document }: ContractDTO) =>
  ('resignation' in document && document.resignation.last_work_date?.replaceAll('-', '.')) || '-';

const Contracts = ({ isResignation = false }: ContractManagementProps) => {
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const contractsQuery = useContractsQuery();
  const optionsQuery = useContractOptionsQuery();
  const sealQuery = useSealQuery();
  const reissueMutation = useReissueLinkMutation();
  const cancelMutation = useCancelContractMutation();
  const deleteMutation = useDeleteContractMutation();
  const downloadMutation = useDownloadContractMutation();
  const closeDialog = () => setDialog(null);
  const showLink = (link: ContractLinkDTO) => setDialog({ type: 'link', link });

  const label = isResignation ? '사직서' : '계약서';
  const all = (contractsQuery.data ?? []).filter(
    ({ kind }) => (kind === 'resign') === isResignation,
  );
  const contracts = all.filter(({ name }) => name.includes(search.trim()));
  const hasNoSeal = !isResignation && sealQuery.data === null;

  return (
    <div className="space-y-4">
      {hasNoSeal && (
        <p className="rounded-xl bg-warning-bg px-4 py-3 text-sm text-gray-900">
          회사 도장을 먼저 등록해야 계약서를 만들 수 있습니다.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-700">총 {contracts.length}건</p>
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <SearchBox label="이름 검색" value={search} onChange={setSearch} />
          {!isResignation && (
            <Button
              variant="outline"
              disabled={!sealQuery.isSuccess}
              onClick={() => setDialog({ type: 'seal' })}
            >
              <Stamp className="size-4" />
              회사 도장
            </Button>
          )}
          <Button
            disabled={
              (!isResignation && !sealQuery.data) || !optionsQuery.data || !contractsQuery.data
            }
            onClick={() => setDialog({ type: 'create' })}
          >
            <Plus className="size-4" />
            {isResignation ? '사직서 링크 만들기' : '계약서 작성'}
          </Button>
        </div>
      </div>

      <QueryState query={contractsQuery}>
        {contracts.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {all.length > 0 ? '찾는 이름이 없습니다.' : `작성한 ${label}가 없습니다.`}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>받는 사람</TableHead>
                  {!isResignation && <TableHead>종류</TableHead>}
                  <TableHead>{isResignation ? '마지막 근무일' : '계약기간'}</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>작성</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody className="[&_td]:py-2.5 [&_td]:text-gray-900">
                {contracts.map((contract) => {
                  const { id, name, status } = contract;
                  const time = getStatusTime(contract);
                  return (
                    <TableRow key={id}>
                      <TableCell>
                        <p className="font-semibold">{name}</p>
                        <p className="text-xs text-gray-500">
                          {contract.phone}
                          {contract.user_id === null && ' · 가입 전'}
                        </p>
                      </TableCell>
                      {!isResignation && <TableCell>{getKindLabel(contract.kind)}</TableCell>}
                      <TableCell className="tabular-nums">
                        {isResignation ? getLastWorkDate(contract) : formatPeriod(contract)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
                        {time && <p className="mt-1 text-xs text-gray-500 tabular-nums">{time}</p>}
                      </TableCell>
                      <TableCell>
                        {contract.created_by}
                        <p className="text-xs text-gray-500 tabular-nums">
                          {formatDateTime(contract.created_at).slice(0, 10)}
                        </p>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDialog({ type: 'view', contract })}
                        >
                          <Eye className="size-4" />
                          보기
                        </Button>
                        {status === 'signed' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDialog({ type: 'record', contract })}
                          >
                            <History className="size-4" />
                            서명 기록
                          </Button>
                        ) : (
                          status !== 'canceled' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDialog({ type: 'reissue', contract })}
                              >
                                <Link2 className="size-4" />새 링크
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="hover:bg-red-50 hover:text-red-600"
                                onClick={() => setDialog({ type: 'cancel', contract })}
                              >
                                <Ban className="size-4" />
                                취소
                              </Button>
                            </>
                          )
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={downloadMutation.isPending}
                          onClick={() =>
                            downloadMutation.mutate({ id, filename: getPdfName(contract, name) })
                          }
                        >
                          <Download className="size-4" />
                          PDF
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                          aria-label={`${name} ${label} 삭제`}
                          onClick={() => setDialog({ type: 'delete', contract })}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryState>

      {dialog?.type === 'create' && optionsQuery.data && isResignation && (
        <ResignationDialog
          employees={optionsQuery.data.employees}
          onCreated={showLink}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'create' && optionsQuery.data && !isResignation && (
        <ContractDialog
          options={optionsQuery.data}
          contracts={all}
          onCreated={showLink}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'seal' && (
        <SealDialog seal={sealQuery.data ?? null} onClose={closeDialog} />
      )}
      {dialog?.type === 'link' && <LinkDialog link={dialog.link} onClose={closeDialog} />}
      {dialog?.type === 'view' && (
        <ContractViewDialog contract={dialog.contract} onClose={closeDialog} />
      )}
      {dialog?.type === 'record' && (
        <SignRecordDialog contract={dialog.contract} onClose={closeDialog} />
      )}
      {dialog?.type === 'reissue' && (
        <ConfirmDialog
          open
          title={`${dialog.contract.name}님에게 보낼 링크를 새로 만들까요?`}
          description="이전에 보낸 링크와 비밀번호는 바로 쓸 수 없게 됩니다."
          confirmLabel="새 링크 만들기"
          isPending={reissueMutation.isPending}
          onConfirm={() => reissueMutation.mutate(dialog.contract.id, { onSuccess: showLink })}
          onCancel={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title={`${dialog.contract.name}님의 ${label}를 삭제할까요?`}
          description={
            dialog.contract.status === 'signed'
              ? `서명이 끝난 ${label}입니다. 실제 ${label}는 퇴사 후 3년간 보관해야 하니 잘못 작성한 경우에만 삭제하세요. 직원도 더는 볼 수 없으며 되돌릴 수 없습니다.`
              : '보낸 링크도 바로 쓸 수 없게 되며 되돌릴 수 없습니다.'
          }
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.contract.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
      {dialog?.type === 'cancel' && (
        <ConfirmDialog
          open
          title={`${dialog.contract.name}님의 ${label}를 취소할까요?`}
          description="보낸 링크로 더는 서명할 수 없으며 되돌릴 수 없습니다."
          confirmLabel={`${label} 취소`}
          cancelLabel="닫기"
          variant="destructive"
          isPending={cancelMutation.isPending}
          onConfirm={() => cancelMutation.mutate(dialog.contract.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

const ContractManagement = (props: ContractManagementProps) =>
  IS_CONTRACT_AVAILABLE ? (
    <Contracts {...props} />
  ) : (
    <p className="py-16 text-center text-sm text-gray-600">사용할 수 없는 기능입니다.</p>
  );

export default ContractManagement;
