import { CircleCheck, Download } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { useOpenContractMutation, useSignPageQuery } from '../api/queries';
import { formatDateTime, getDocumentName } from '../model/contract';

import DocumentView from './DocumentView';
import Field from './Field';
import SignForm from './SignForm';

import type { ContractKind, ContractStatus, SignDocumentDTO } from '../api/dto';

import { BASE_URL } from '@/shared/api/apiClients';
import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';

const CLOSED: Partial<Record<ContractStatus, string>> = {
  locked: '비밀번호를 5번 틀려 링크가 잠겼습니다. 담당자에게 새 링크를 요청해 주세요.',
  expired: '링크가 만료되었습니다. 담당자에게 새 링크를 요청해 주세요.',
  canceled: '취소된 문서입니다. 담당자에게 문의해 주세요.',
};

const Notice = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="py-6 text-center">
    <h1 className="text-lg font-bold text-gray-900">{title}</h1>
    <p className="mt-2 text-[15px] text-gray-600">{children}</p>
  </div>
);

interface PasswordFormProps {
  token: string;
  kind: ContractKind;
  name: string;
  onOpen: (password: string, result: SignDocumentDTO) => void;
}

const PasswordForm = ({ token, kind, name, onOpen }: PasswordFormProps) => {
  const [password, setPassword] = useState('');
  const openMutation = useOpenContractMutation(token);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length !== 6 || openMutation.isPending) return;
    openMutation.mutate(password, { onSuccess: (result) => onOpen(password, result) });
  };

  return (
    <form onSubmit={handleSubmit}>
      <h1 className="text-xl font-bold text-gray-900">
        {name}님의 {getDocumentName(kind)}
      </h1>
      <p className="mt-2 mb-6 text-[15px] text-gray-600">
        담당자에게 받은 비밀번호 6자리를 입력해 주세요.
      </p>
      <Field
        id="sign-password"
        label="비밀번호"
        error={openMutation.isError ? getErrorMessage(openMutation.error) : undefined}
      >
        <Input
          id="sign-password"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="h-12 text-center text-xl tracking-[0.4em] tabular-nums md:text-xl"
          value={password}
          onChange={(e) => setPassword(e.target.value.replace(/\D/g, ''))}
        />
      </Field>
      <Button
        type="submit"
        size="lg"
        className="mt-5 w-full"
        disabled={password.length !== 6 || openMutation.isPending}
      >
        {openMutation.isPending ? <Spinner className="size-4" /> : `${getDocumentName(kind)} 열기`}
      </Button>
    </form>
  );
};

const Signed = ({ kind, result }: { kind: ContractKind; result: SignDocumentDTO }) => (
  <div className="py-4 text-center">
    <CircleCheck className="mx-auto size-12 text-success" />
    <h1 className="mt-4 text-xl font-bold text-gray-900">
      {kind === 'resign' ? '사직서를 제출했습니다' : '서명이 완료되었습니다'}
    </h1>
    <p className="mt-2 text-[15px] text-gray-600">
      {result.signed_at && formatDateTime(result.signed_at)}에 서명했습니다. 파일을 내려받아 보관해
      주세요.
    </p>
    <Button asChild size="lg" className="mt-6 w-full">
      <a href={`${BASE_URL}${result.pdf_path}`} target="_blank" rel="noreferrer">
        <Download className="size-4" />
        {getDocumentName(kind)} PDF 받기
      </a>
    </Button>
    <p className="mt-4 text-sm text-gray-500">
      {formatDateTime(result.expires_at)}까지 이 링크에서 다시 받을 수 있고, 직원 계정이 있으면
      마이페이지에서 언제든 볼 수 있습니다.
    </p>
  </div>
);

/** 링크를 받은 사람이 로그인 없이 근로계약서나 사직서를 읽고 서명하는 화면 */
const SignContract = ({ token }: { token: string }) => {
  const pageQuery = useSignPageQuery(token);
  const [opened, setOpened] = useState<{ password: string; result: SignDocumentDTO } | null>(null);

  const kind = pageQuery.data?.kind ?? 'full';

  if (opened?.result.signed_at) return <Signed kind={kind} result={opened.result} />;
  if (opened) {
    return (
      <>
        <DocumentView document={opened.result.document} />
        <hr className="my-8 border-gray-200" />
        <SignForm
          token={token}
          password={opened.password}
          kind={kind}
          name={opened.result.document.worker.name}
          onSigned={(result) => {
            setOpened({ ...opened, result });
            window.scrollTo(0, 0);
          }}
        />
      </>
    );
  }
  if (pageQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }
  if (!pageQuery.data) {
    return <Notice title="문서를 열 수 없습니다">{getErrorMessage(pageQuery.error)}</Notice>;
  }

  const { name, status } = pageQuery.data;
  const closed = CLOSED[status];
  if (closed) return <Notice title="문서를 열 수 없습니다">{closed}</Notice>;
  return (
    <PasswordForm
      token={token}
      kind={kind}
      name={name}
      onOpen={(password, result) => setOpened({ password, result })}
    />
  );
};

export default SignContract;
