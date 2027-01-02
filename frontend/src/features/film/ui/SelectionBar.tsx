import { format } from 'date-fns';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { useDeleteFilmsMutation, useUpdateFilmsMutation } from '../api/queries';
import { SETTLEMENT_OPTIONS } from '../model/settlement';

import DistributorInput from './DistributorInput';

import type { FilmDistributorDTO, FilmDTO, UpdateFilmsRequestDTO } from '../api/dto';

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';

interface SelectionBarProps {
  films: FilmDTO[];
  distributors: FilmDistributorDTO[];
  /** 상영 종료 탭인지 */
  isEnded: boolean;
  onClear: () => void;
}

/** 체크한 영화를 한 번에 바꾸거나 삭제한다 */
const SelectionBar = ({ films, distributors, isEnded, onClear }: SelectionBarProps) => {
  const [dialog, setDialog] = useState<'distributor' | 'end' | 'delete' | null>(null);
  const [distributor, setDistributor] = useState('');
  const today = format(new Date(), 'yyyy-MM-dd');
  const [endedOn, setEndedOn] = useState(today);
  const updateMutation = useUpdateFilmsMutation();
  const deleteMutation = useDeleteFilmsMutation();
  const isPending = updateMutation.isPending || deleteMutation.isPending;

  const ids = films.map(({ id }) => id);
  const titles =
    films.length > 1 ? `'${films[0].title}' 외 ${films.length - 1}편` : `'${films[0].title}'`;
  const update = (changes: Omit<UpdateFilmsRequestDTO, 'ids'>) =>
    updateMutation.mutate({ ids, ...changes }, { onSuccess: onClear });
  const isEndDialog = dialog === 'end';

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-mega-soft px-4 py-2">
      <span className="mr-auto text-sm font-semibold text-gray-900">{films.length}편 선택</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={isPending}>
            정산 방식
            <ChevronDown className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => update({ settlement: '' })}>
            배급사 설정대로
          </DropdownMenuItem>
          {SETTLEMENT_OPTIONS.map(({ value, label, changes }) => (
            <DropdownMenuItem key={value} onSelect={() => update(changes)}>
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() => setDialog('distributor')}
      >
        배급사 지정
      </Button>
      {isEnded ? (
        <Button
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => update({ ended_on: null })}
        >
          다시 상영 중으로
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled={isPending} onClick={() => setDialog('end')}>
          상영 종료
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        className="text-danger"
        disabled={isPending}
        onClick={() => setDialog('delete')}
      >
        삭제
      </Button>
      <Button variant="ghost" size="sm" onClick={onClear}>
        선택 해제
      </Button>

      {(dialog === 'distributor' || isEndDialog) && (
        <Dialog open onOpenChange={(open) => !open && setDialog(null)}>
          <DialogContent className="sm:max-w-sm">
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                update(isEndDialog ? { ended_on: endedOn } : { distributor });
              }}
            >
              <DialogHeader>
                <DialogTitle>{isEndDialog ? '상영 종료' : '배급사 지정'}</DialogTitle>
                <DialogDescription>
                  {titles}
                  {isEndDialog && '을(를) 상영 종료 탭으로 옮깁니다. 기록은 그대로 남습니다.'}
                </DialogDescription>
              </DialogHeader>
              {isEndDialog ? (
                <div className="space-y-1.5">
                  <Label htmlFor="films-ended">마지막 상영일</Label>
                  <Input
                    id="films-ended"
                    type="date"
                    max={today}
                    value={endedOn}
                    onChange={(e) => setEndedOn(e.target.value)}
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="films-distributor">배급사</Label>
                  <DistributorInput
                    id="films-distributor"
                    value={distributor}
                    distributors={distributors}
                    onChange={setDistributor}
                  />
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialog(null)}>
                  취소
                </Button>
                <Button
                  type="submit"
                  disabled={isPending || (isEndDialog ? !endedOn : !distributor.trim())}
                >
                  {isEndDialog ? '상영 종료' : '지정'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          open
          title={`영화 ${films.length}편을 삭제하시겠습니까?`}
          description={`${titles}의 전송 현황, KDM, 정산 기록이 함께 삭제되며 되돌릴 수 없습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(ids, { onSuccess: onClear })}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
};

export default SelectionBar;
