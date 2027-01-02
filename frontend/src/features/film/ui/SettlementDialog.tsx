import { useUpdateSettlementsMutation } from '../api/queries';
import { formatWeek, getUnsettledWeeks } from '../model/settlement';

import type { FilmDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { formatWeekRange } from '@/shared/lib/weekday';

interface SettlementDialogProps {
  film: FilmDTO;
  onClose: () => void;
}

/** 주마다 정산했는지 체크한다. 누르면 바로 저장된다 */
const SettlementDialog = ({ film, onClose }: SettlementDialogProps) => {
  const mutation = useUpdateSettlementsMutation();
  const unsettled = getUnsettledWeeks(film);
  const save = (weeks: string[], done: boolean) =>
    mutation.mutate({ filmId: film.id, weeks, done });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{film.title} 주정산</DialogTitle>
          <DialogDescription>
            정산을 마친 주에 체크하세요. 한 주({formatWeekRange(film.week_day)})가 끝나면 목록에
            추가됩니다.
          </DialogDescription>
        </DialogHeader>
        {film.weeks.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-600">
            {film.release_date ? '아직 정산할 주가 없습니다.' : '개봉일을 입력하면 주가 나옵니다.'}
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {[...film.weeks].reverse().map(({ start, done }) => (
              <li key={start}>
                <label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50">
                  <Checkbox
                    checked={done}
                    disabled={mutation.isPending}
                    onCheckedChange={() => save([start], !done)}
                  />
                  <span className="text-gray-900 tabular-nums">{formatWeek(start)}</span>
                  <span className="ml-auto text-xs text-gray-600">{done ? '완료' : ''}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          {unsettled.length > 1 && (
            <Button
              variant="outline"
              disabled={mutation.isPending}
              onClick={() =>
                save(
                  unsettled.map(({ start }) => start),
                  true,
                )
              }
            >
              {unsettled.length}주 모두 완료
            </Button>
          )}
          <Button onClick={onClose}>닫기</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SettlementDialog;
