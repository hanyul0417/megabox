import { useMemo, useState, type ReactNode } from 'react';

import { useSignContractMutation } from '../api/queries';
import { formatKoreanDate } from '../model/contract';
import { createStamp } from '../model/image';

import Field from './Field';
import SignaturePad from './SignaturePad';

import type { ContractKind, SignDocumentDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { Input } from '@/shared/components/ui/input';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

const METHODS = [
  { key: 'draw', label: '직접 서명' },
  { key: 'stamp', label: '도장 만들기' },
] as const;

const RETENTION = ['보관 기간', '퇴사(계정이 없으면 계약 종료) 후 3년'] as const;

/** 문서별 동의 문구와 개인정보 안내 */
const TEXTS = {
  contract: {
    agree: '계약 내용을 모두 확인했으며, 이 내용으로 전자서명해 계약을 체결합니다.',
    signature: '서명은 계약서의 근로자 서명란, 교부확인, 별첨에 함께 들어갑니다.',
    submit: '서명 완료하기',
    privacy: [
      ['수집 항목', '이름, 생년월일, 연락처, 주소, 서명(도장), 접속 IP와 기기 정보'],
      ['목적', '근로계약 체결, 계약서 교부와 보관'],
      RETENTION,
      ['거부할 권리', '동의하지 않을 수 있으며, 이 경우 담당자에게 종이 계약서를 요청해 주세요.'],
    ],
  },
  resign: {
    agree: '본인의 뜻으로 작성했으며, 위 내용으로 전자서명해 사직서를 제출합니다.',
    signature: '제출한 뒤에는 내용을 고칠 수 없습니다.',
    submit: '사직서 제출하기',
    privacy: [
      [
        '수집 항목',
        '이름, 생년월일, 연락처, 직급, 입사일, 마지막 근무일, 사직 사유, 서명(도장), 접속 IP와 기기 정보',
      ],
      ['목적', '퇴사 처리와 사직서 보관'],
      ['보관 기간', '퇴사 후 3년'],
      ['거부할 권리', '동의하지 않을 수 있으며, 이 경우 담당자에게 종이 사직서를 제출해 주세요.'],
    ],
  },
} as const;

interface AgreementProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

const Agreement = ({ checked, onChange, children }: AgreementProps) => (
  <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug text-gray-900">
    <Checkbox
      className="mt-px size-5"
      checked={checked}
      onCheckedChange={(value) => onChange(value === true)}
    />
    {children}
  </label>
);

interface SignFormProps {
  token: string;
  password: string;
  kind: ContractKind;
  name: string;
  onSigned: (result: SignDocumentDTO) => void;
}

/** 근로계약서는 주소, 사직서는 마지막 근무일과 사유를 입력하고 서명한다 */
const SignForm = ({ token, password, kind, name, onSigned }: SignFormProps) => {
  const isResignation = kind === 'resign';
  const texts = TEXTS[isResignation ? 'resign' : 'contract'];
  const [address, setAddress] = useState('');
  const [lastWorkDate, setLastWorkDate] = useState('');
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState<(typeof METHODS)[number]['key']>('draw');
  const [drawing, setDrawing] = useState<string | null>(null);
  const [agreeContract, setAgreeContract] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const stamp = useMemo(() => createStamp(name), [name]);
  const signMutation = useSignContractMutation(token);

  const signature = method === 'draw' ? drawing : stamp;
  const getMissing = () => {
    if (!isResignation && address.trim().length < 5) return '주소를 입력해 주세요.';
    if (isResignation && !lastWorkDate) return '마지막 근무일을 입력해 주세요.';
    if (isResignation && !reason.trim()) return '사직 사유를 입력해 주세요.';
    if (!signature) return '서명을 해 주세요.';
    if (!agreeContract || !agreePrivacy) return '두 항목에 모두 동의해 주세요.';
    return null;
  };
  const missing = getMissing();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (missing || !signature || signMutation.isPending) return;
    signMutation.mutate(
      {
        ...(isResignation ? { last_work_date: lastWorkDate, reason } : { address }),
        password,
        signature,
        agree_contract: true,
        agree_privacy: true,
      },
      { onSuccess: onSigned },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {isResignation ? (
        <>
          <Field id="sign-last-day" label="마지막 근무일">
            <Input
              id="sign-last-day"
              type="date"
              max="2099-12-31"
              value={lastWorkDate}
              onChange={(e) => setLastWorkDate(e.target.value)}
            />
          </Field>
          <Field id="sign-reason" label="사직 사유">
            <Textarea
              id="sign-reason"
              rows={4}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          {lastWorkDate && (
            <p className="rounded-xl bg-gray-50 p-4 text-[15px] leading-relaxed text-gray-900">
              본인은 위 사유로 {formatKoreanDate(lastWorkDate)}까지 근무하고 사직하고자 하여 이
              사직서를 제출합니다.
            </p>
          )}
        </>
      ) : (
        <Field id="sign-address" label="주소">
          <Input
            id="sign-address"
            autoComplete="street-address"
            maxLength={200}
            placeholder="동·호수까지 입력해 주세요"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </Field>
      )}

      <div>
        <SegmentedTabs items={METHODS} value={method} onChange={setMethod} aria-label="서명 방법" />
        <div className="mt-3">
          {/* 탭을 옮겨도 그린 서명이 지워지지 않게 숨기기만 한다 */}
          <div hidden={method !== 'draw'}>
            <SignaturePad onChange={setDrawing} />
          </div>
          {method === 'stamp' && stamp && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-gray-300 bg-white py-6">
              <img src={stamp} alt={`${name} 도장`} className="size-28" />
              <p className="text-sm text-gray-600">{name}님의 이름으로 만든 도장을 찍습니다.</p>
            </div>
          )}
        </div>
        <p className="mt-2 text-xs text-gray-500">{texts.signature}</p>
      </div>

      <div className="space-y-4 rounded-xl border border-gray-200 p-4">
        <Agreement checked={agreeContract} onChange={setAgreeContract}>
          {texts.agree}
        </Agreement>
        <Agreement checked={agreePrivacy} onChange={setAgreePrivacy}>
          개인정보 수집·이용에 동의합니다.
        </Agreement>
        <dl className="grid grid-cols-[5rem_1fr] gap-y-1 rounded-lg bg-gray-50 p-3 text-[13px] leading-relaxed text-gray-700">
          {texts.privacy.map(([label, text]) => (
            <div key={label} className="contents">
              <dt className="text-gray-500">{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!!missing || signMutation.isPending}
        >
          {signMutation.isPending ? <Spinner className="size-4" /> : texts.submit}
        </Button>
        {missing && <p className="mt-2 text-center text-sm text-gray-500">{missing}</p>}
      </div>
    </form>
  );
};

export default SignForm;
