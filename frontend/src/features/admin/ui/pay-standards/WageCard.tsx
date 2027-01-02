import { Download } from 'lucide-react';
import { toast } from 'sonner';

import { useSyncDefaultWageMutation } from '../../api/queries';

import StandardCard from './StandardCard';

import type { DefaultWageResponseDTO } from '../../api/dto';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';

interface WageCardProps {
  year: number;
  wages: DefaultWageResponseDTO[];
}

const WageCard = ({ year, wages }: WageCardProps) => {
  const syncMutation = useSyncDefaultWageMutation();
  const wage = wages.find((item) => item.year === year)?.wage;
  const lastWage = wages.find((item) => item.year === year - 1)?.wage;

  const handleSync = () =>
    syncMutation.mutate(year, {
      onSuccess: (data) =>
        toast.success(`${data.year}년 최저시급은 ${data.wage.toLocaleString()}원입니다.`),
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <StandardCard
      title="최저시급"
      actions={
        <Button variant="outline" size="sm" onClick={handleSync} disabled={syncMutation.isPending}>
          {syncMutation.isPending ? <Spinner className="size-4" /> : <Download />}
          불러오기
        </Button>
      }
    >
      {wage === undefined ? (
        <p className="text-sm text-muted-foreground">아직 없습니다.</p>
      ) : (
        <>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{wage.toLocaleString()}원</p>
          {lastWage !== undefined && (
            <p className="mt-1 text-sm text-gray-500 tabular-nums">
              {year - 1}년 {lastWage.toLocaleString()}원
            </p>
          )}
        </>
      )}
    </StandardCard>
  );
};

export default WageCard;
