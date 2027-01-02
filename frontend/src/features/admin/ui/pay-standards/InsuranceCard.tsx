import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  useCreateInsuranceRateMutation,
  useDeleteInsuranceRateMutation,
  useUpdateInsuranceRateMutation,
} from '../../api/queries';
import { getDeduction, RATE_FIELDS, toRates } from '../../model/payStandard';

import StandardCard from './StandardCard';

import type { InsuranceRateResponseDTO } from '../../api/dto';
import type { RateKey, Rates } from '../../model/payStandard';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';

const SALARY = 2_000_000;

interface RateDialogProps {
  year: number;
  /** 저장된 요율. 없으면 새로 등록한다 */
  rates?: Rates;
  lastRates?: Rates;
  onDelete: () => void;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const RateDialog = ({ year, rates, lastRates, onDelete, onClose }: RateDialogProps) => {
  const initial = rates ?? lastRates;
  const [form, setForm] = useState<Record<RateKey, string>>({
    national_pension_rate: String(initial?.national_pension_rate ?? ''),
    health_insurance_rate: String(initial?.health_insurance_rate ?? ''),
    long_term_care_rate: String(initial?.long_term_care_rate ?? ''),
    employment_insurance_rate: String(initial?.employment_insurance_rate ?? ''),
  });
  const createMutation = useCreateInsuranceRateMutation();
  const updateMutation = useUpdateInsuranceRateMutation();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const isValid = Object.values(form).every(
    (value) => value !== '' && Number(value) >= 0 && Number(value) <= 100,
  );

  const handleSave = () => {
    const data = {
      year,
      national_pension_rate: Number(form.national_pension_rate),
      health_insurance_rate: Number(form.health_insurance_rate),
      long_term_care_rate: Number(form.long_term_care_rate),
      employment_insurance_rate: Number(form.employment_insurance_rate),
    };
    const options = {
      onSuccess: () => {
        toast.success(`${year}년 4대보험 요율을 저장했습니다.`);
        onClose();
      },
      onError: (error: Error) => toast.error(getErrorMessage(error)),
    };
    if (rates) updateMutation.mutate({ year, data }, options);
    else createMutation.mutate(data, options);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{year}년 4대보험 요율</DialogTitle>
          <DialogDescription>
            {rates
              ? `저장하면 ${year}년 급여의 공제액이 모두 새 요율로 계산됩니다.`
              : lastRates
                ? `${year - 1}년 요율을 채워 두었습니다. 바뀐 항목만 고치세요.`
                : '직원이 부담하는 요율을 입력하세요.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (isValid && !isPending) handleSave();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            {RATE_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <Label htmlFor={field.key}>
                  {field.label}
                  {'note' in field && (
                    <span className="text-xs leading-none font-normal text-gray-500">
                      {field.note}
                    </span>
                  )}
                </Label>
                <div className="relative">
                  <Input
                    id={field.key}
                    type="number"
                    inputMode="decimal"
                    step="0.0001"
                    min={0}
                    max={100}
                    className="pr-8"
                    value={form[field.key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-gray-500">
                    %
                  </span>
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            {rates && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:mr-auto"
                onClick={onDelete}
                disabled={isPending}
              >
                삭제
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              취소
            </Button>
            <Button type="submit" disabled={!isValid || isPending}>
              {isPending ? <Spinner className="size-4" /> : '저장'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

interface InsuranceCardProps {
  year: number;
  rateList: InsuranceRateResponseDTO[];
}

const InsuranceCard = ({ year, rateList }: InsuranceCardProps) => {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const deleteMutation = useDeleteInsuranceRateMutation();

  const findRates = (target: number) => {
    const found = rateList.find((item) => item.year === target);
    return found && toRates(found);
  };
  const rates = findRates(year);
  const lastRates = findRates(year - 1);

  const handleDelete = () =>
    deleteMutation.mutate(year, {
      onSuccess: () => {
        toast.success(`${year}년 4대보험 요율을 삭제했습니다.`);
        setDialog(null);
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <StandardCard
      title="4대보험 요율"
      actions={
        <Button variant="outline" size="sm" onClick={() => setDialog('edit')}>
          {rates ? <Pencil /> : <Plus />}
          {rates ? '수정' : '입력'}
        </Button>
      }
    >
      {rates ? (
        <>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {RATE_FIELDS.map(({ key, label }) => (
              <div key={key}>
                <dt className="text-sm text-gray-500">{label}</dt>
                <dd className="mt-0.5 text-lg font-bold text-gray-900 tabular-nums">
                  {rates[key]}%
                </dd>
                {lastRates && lastRates[key] !== rates[key] && (
                  <dd className="text-xs text-gray-500 tabular-nums">
                    {year - 1}년 {lastRates[key]}%
                  </dd>
                )}
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-gray-500 tabular-nums">
            급여 200만원이면 {getDeduction(SALARY, rates).toLocaleString()}원을 공제합니다.
            장기요양은 건강보험료에 곱합니다.
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          아직 없습니다. 입력하지 않으면 4대보험이 공제되지 않습니다.
        </p>
      )}

      {dialog === 'edit' && (
        <RateDialog
          year={year}
          rates={rates}
          lastRates={lastRates}
          onDelete={() => setDialog('delete')}
          onClose={() => setDialog(null)}
        />
      )}
      <ConfirmDialog
        open={dialog === 'delete'}
        title={`${year}년 4대보험 요율을 삭제할까요?`}
        description={`${year}년 급여에서 4대보험이 공제되지 않습니다.`}
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setDialog(null)}
      />
    </StandardCard>
  );
};

export default InsuranceCard;
