import { format, parseISO } from 'date-fns';
import { Timer } from 'lucide-react';
import { useState } from 'react';

import {
  useRevertRoundingMutation,
  useRoundingHistoryQuery,
  useRoundTimesMutation,
} from '../api/queries';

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

const RULES = [
  ['1~14분', '정각'],
  ['15~29분', '15분'],
  ['30~45분', '45분'],
  ['46~59분', '다음 정각'],
];

interface RoundingProps {
  /** YYYY-MM */
  month: string;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const RoundingDialog = ({ month, onClose }: RoundingProps & { onClose: () => void }) => {
  const [password, setPassword] = useState('');
  const roundMutation = useRoundTimesMutation();
  const canSubmit = password !== '' && !roundMutation.isPending;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{format(parseISO(`${month}-01`), 'yyyy년 M월')} 시간 보정</DialogTitle>
          <DialogDescription>
            이 달의 모든 출근·퇴근 시각을 아래처럼 맞추고 급여를 다시 계산합니다. 휴식 시각은 바뀌지
            않습니다.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) roundMutation.mutate({ month, password }, { onSuccess: onClose });
          }}
        >
          <dl className="divide-y divide-gray-100 rounded-lg border border-gray-200 text-sm tabular-nums">
            {RULES.map(([from, to]) => (
              <div key={from} className="flex justify-between px-3 py-2">
                <dt className="text-gray-600">{from}</dt>
                <dd className="font-semibold text-gray-900">{to}</dd>
              </div>
            ))}
          </dl>
          <div className="space-y-1.5">
            <Label htmlFor="rounding-password">내 비밀번호</Label>
            <Input
              id="rounding-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {roundMutation.isPending ? <Spinner className="size-4" /> : '보정'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export const RoundingButton = ({ month }: RoundingProps) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        <Timer className="size-4" />
        시간 보정
      </Button>
      {isOpen && <RoundingDialog month={month} onClose={() => setIsOpen(false)} />}
    </>
  );
};

/** 이미 보정한 달이면 언제 했는지 알려 주고 되돌릴 수 있게 한다 */
export const RoundingNotice = ({ month }: RoundingProps) => {
  const [isReverting, setIsReverting] = useState(false);
  const { data: history } = useRoundingHistoryQuery(month);
  const revertMutation = useRevertRoundingMutation();
  if (!history) return null;

  const appliedAt = format(parseISO(history.applied_at), 'M월 d일 HH:mm');
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 py-1.5 pr-1.5 pl-3 text-sm text-gray-700">
      {appliedAt}에 시간 보정을 했습니다. ({history.adjusted_count}건 변경)
      <Button variant="ghost" size="sm" onClick={() => setIsReverting(true)}>
        되돌리기
      </Button>
      <ConfirmDialog
        open={isReverting}
        title="시간 보정을 되돌리시겠습니까?"
        description={`${appliedAt}에 보정하기 전의 시각으로 돌아가고 급여를 다시 계산합니다.`}
        confirmLabel="되돌리기"
        isPending={revertMutation.isPending}
        onConfirm={() =>
          revertMutation.mutate(history.id, { onSuccess: () => setIsReverting(false) })
        }
        onCancel={() => setIsReverting(false)}
      />
    </div>
  );
};
