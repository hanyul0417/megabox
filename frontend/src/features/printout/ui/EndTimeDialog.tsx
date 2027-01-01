import { useState } from 'react';

import { useSaveDurationsMutation } from '../api/queries';
import { formatDiff, parseDuration, toTimeInput, type MovieEndTime } from '../model/endTime';
import { formatTime } from '../model/usherSchedule';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';

interface EndTimeDialogProps {
  movies: MovieEndTime[];
  /** 영화명 → 저장된 실제 상영시간(분) */
  durations: ReadonlyMap<string, number>;
  onClose: () => void;
}

/** 엑셀의 종료시간이 실제와 다른 영화를 고친다. 열 때마다 새로 마운트해서 사용한다 */
const EndTimeDialog = ({ movies, durations, onClose }: EndTimeDialogProps) => {
  const [drafts, setDrafts] = useState<ReadonlyMap<string, string>>(new Map());
  const saveMutation = useSaveDurationsMutation();

  const rows = movies.map((movie) => {
    const excelMinutes = movie.excelEnd - movie.start;
    const savedMinutes = durations.get(movie.title) ?? excelMinutes;
    const value = drafts.get(movie.title) ?? toTimeInput(movie.start + savedMinutes);
    // 고치지 않은 영화는 저장된 값을 그대로 둔다
    const minutes = drafts.has(movie.title) ? parseDuration(movie, value) : savedMinutes;
    return { ...movie, excelMinutes, savedMinutes, value, minutes };
  });
  const changes = rows.flatMap(({ title, minutes, savedMinutes, excelMinutes }) =>
    minutes === null || minutes === savedMinutes
      ? []
      : // 엑셀과 같아지면 수정을 지운다
        [{ title, minutes: minutes === excelMinutes ? null : minutes }],
  );
  const canSave =
    changes.length > 0 && rows.every(({ minutes }) => minutes !== null) && !saveMutation.isPending;

  const setDraft = (title: string, value: string) =>
    setDrafts((prev) => new Map(prev).set(title, value));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>종료시간 수정</DialogTitle>
          <DialogDescription>
            첫 회의 실제 종료시간을 넣으면 그 영화의 모든 회차에 적용되고, 다음 파일에도 쓰입니다.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) saveMutation.mutate(changes, { onSuccess: onClose });
          }}
        >
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {rows.map(({ title, showCount, start, excelEnd, excelMinutes, value, minutes }) => (
              <li key={title} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="break-anywhere text-sm font-semibold text-gray-900">{title}</p>
                  <p className="text-xs text-gray-500 tabular-nums">
                    {showCount}회 · 첫 회 {formatTime(start)} 시작 · 엑셀 종료{' '}
                    {formatTime(excelEnd)}
                  </p>
                  {minutes === null ? (
                    <p className="text-xs font-semibold text-danger">종료시간을 확인해 주세요</p>
                  ) : (
                    minutes !== excelMinutes && (
                      <p className="text-xs">
                        <span className="font-semibold text-mega-secondary">
                          {formatDiff(minutes - excelMinutes)}
                        </span>
                        <button
                          type="button"
                          className="ml-2 rounded text-gray-500 hover:underline"
                          onClick={() => setDraft(title, toTimeInput(excelEnd))}
                        >
                          엑셀 시간으로
                        </button>
                      </p>
                    )
                  )}
                </div>
                <Input
                  type="time"
                  aria-label={`${title} 첫 회 종료시간`}
                  aria-invalid={minutes === null}
                  className="w-32 shrink-0 tabular-nums"
                  value={value}
                  disabled={saveMutation.isPending}
                  onChange={(e) => setDraft(title, e.target.value)}
                />
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : '저장'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EndTimeDialog;
