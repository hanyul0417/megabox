import { useState } from 'react';

import { useSaveDetailsMutation } from '../api/queries';

import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';

/** 0001013000000 → 000101-3000000 */
const formatSsn = (text: string) => {
  const digits = text.replace(/\D/g, '').slice(0, 13);
  return digits.length <= 6 ? digits : `${digits.slice(0, 6)}-${digits.slice(6)}`;
};

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}

const Field = ({ id, label, hint, children }: FieldProps) => (
  <div className="min-w-0 space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint && <p className="text-xs text-gray-500">{hint}</p>}
  </div>
);

/** 승인된 뒤 처음 로그인했을 때 급여와 신고에 필요한 정보를 받는다 */
const DetailsStep = ({ onSkip }: { onSkip: () => void }) => {
  const [ssn, setSsn] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [healthCertExpire, setHealthCertExpire] = useState('');
  const saveMutation = useSaveDetailsMutation();
  const canSave = ssn.length === 14 && !saveMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    saveMutation.mutate({
      ssn,
      bank_name: bankName.trim() || undefined,
      account_number: accountNumber.trim() || undefined,
      health_cert_expire: healthCertExpire || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="off">
      <h1 className="text-xl font-bold text-gray-900">급여에 필요한 정보를 입력해 주세요</h1>
      <p className="mt-2 text-[15px] text-gray-600">
        급여 지급과 4대보험 신고에 쓰며, 동료에게는 보이지 않습니다.
      </p>
      <div className="mt-6 space-y-5">
        <Field
          id="details-ssn"
          label="주민등록번호"
          hint="소득세법, 고용보험법 등 법령에 따라 수집하며 암호화해 보관합니다."
        >
          <Input
            id="details-ssn"
            inputMode="numeric"
            placeholder="000000-0000000"
            value={ssn}
            onChange={(e) => setSsn(formatSsn(e.target.value))}
          />
        </Field>
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
          <Field id="details-bank" label="은행 (선택)">
            <Input
              id="details-bank"
              maxLength={50}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
          </Field>
          <Field id="details-account" label="계좌번호 (선택)">
            <Input
              id="details-account"
              inputMode="numeric"
              maxLength={50}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
            />
          </Field>
        </div>
        <Field id="details-health" label="보건증 만료일 (선택)">
          <Input
            id="details-health"
            type="date"
            value={healthCertExpire}
            onChange={(e) => setHealthCertExpire(e.target.value)}
          />
        </Field>
      </div>
      <Button type="submit" size="lg" className="mt-7 w-full" disabled={!canSave}>
        {saveMutation.isPending ? <Spinner className="size-4" /> : '저장하고 시작하기'}
      </Button>
      <Button type="button" variant="ghost" size="lg" className="mt-2 w-full" onClick={onSkip}>
        나중에 입력하기
      </Button>
    </form>
  );
};

export default DetailsStep;
