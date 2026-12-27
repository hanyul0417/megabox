import { useMemo, useState, type ReactNode } from 'react';

import { useSignContractMutation } from '../api/queries';
import { createStamp } from '../model/image';

import Field from './Field';
import SignaturePad from './SignaturePad';

import type { SignDocumentDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { Input } from '@/shared/components/ui/input';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { Spinner } from '@/shared/components/ui/spinner';

const METHODS = [
  { key: 'draw', label: '직접 서명' },
  { key: 'stamp', label: '도장 만들기' },
] as const;

const PRIVACY = [
  ['수집 항목', '이름, 생년월일, 연락처, 주소, 서명(도장), 접속 IP와 기기 정보'],
  ['목적', '근로계약 체결, 계약서 교부와 보관'],
  ['보관 기간', '퇴사(계정이 없으면 계약 종료) 후 3년'],
  ['거부할 권리', '동의하지 않을 수 있으며, 이 경우 담당자에게 종이 계약서를 요청해 주세요.'],
] as const;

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
  name: string;
  onSigned: (result: SignDocumentDTO) => void;
}

/** 주소 입력, 서명 또는 도장, 동의 */
const SignForm = ({ token, password, name, onSigned }: SignFormProps) => {
  const [address, setAddress] = useState('');
  const [method, setMethod] = useState<(typeof METHODS)[number]['key']>('draw');
  const [drawing, setDrawing] = useState<string | null>(null);
  const [agreeContract, setAgreeContract] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const stamp = useMemo(() => createStamp(name), [name]);
  const signMutation = useSignContractMutation(token);

  const signature = method === 'draw' ? drawing : stamp;
  const missing =
    address.trim().length < 5
      ? '주소를 입력해 주세요.'
      : !signature
        ? '서명을 해 주세요.'
        : !agreeContract || !agreePrivacy
          ? '두 항목에 모두 동의해 주세요.'
          : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (missing || !signature || signMutation.isPending) return;
    signMutation.mutate(
      { password, address, signature, agree_contract: true, agree_privacy: true },
      { onSuccess: onSigned },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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
        <p className="mt-2 text-xs text-gray-500">
          서명은 계약서의 근로자 서명란, 교부확인, 별첨에 함께 들어갑니다.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-gray-200 p-4">
        <Agreement checked={agreeContract} onChange={setAgreeContract}>
          계약 내용을 모두 확인했으며, 이 내용으로 전자서명해 계약을 체결합니다.
        </Agreement>
        <Agreement checked={agreePrivacy} onChange={setAgreePrivacy}>
          개인정보 수집·이용에 동의합니다.
        </Agreement>
        <dl className="grid grid-cols-[5rem_1fr] gap-y-1 rounded-lg bg-gray-50 p-3 text-[13px] leading-relaxed text-gray-700">
          {PRIVACY.map(([label, text]) => (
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
          {signMutation.isPending ? <Spinner className="size-4" /> : '서명 완료하기'}
        </Button>
        {missing && <p className="mt-2 text-center text-sm text-gray-500">{missing}</p>}
      </div>
    </form>
  );
};

export default SignForm;
