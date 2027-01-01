import { useState } from 'react';

import { formatDiff, listEndTimes } from '../model/endTime';

import EndTimeDialog from './EndTimeDialog';

import type { ShowDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';

interface EndTimeBarProps {
  /** 엑셀에서 읽은 그대로의 상영 목록 */
  shows: ShowDTO[];
  durations: ReadonlyMap<string, number>;
  isError: boolean;
  onRetry: () => void;
}

/** 종료시간을 수정한 영화 안내와 수정 버튼. 가끔만 쓰므로 한 줄로 작게 둔다 */
const EndTimeBar = ({ shows, durations, isError, onRetry }: EndTimeBarProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const movies = listEndTimes(shows);
  const edited = movies.flatMap(({ title, start, excelEnd }) => {
    const diff = (durations.get(title) ?? excelEnd - start) - (excelEnd - start);
    return diff === 0 ? [] : [`${title} ${formatDiff(diff)}`];
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
      <p className={isError ? 'font-semibold text-danger' : 'text-gray-500'}>
        {isError
          ? '수정한 종료시간을 불러오지 못해 엑셀 시간 그대로 표시합니다.'
          : edited.length > 0 && (
              <>
                <span className="font-semibold text-mega-secondary">종료시간 수정됨</span> ·{' '}
                {edited.join(', ')}
              </>
            )}
      </p>
      <Button
        variant="ghost"
        size="sm"
        className="ml-auto"
        onClick={isError ? onRetry : () => setIsOpen(true)}
      >
        {isError ? '다시 시도' : '종료시간 수정'}
      </Button>
      {isOpen && (
        <EndTimeDialog movies={movies} durations={durations} onClose={() => setIsOpen(false)} />
      )}
    </div>
  );
};

export default EndTimeBar;
