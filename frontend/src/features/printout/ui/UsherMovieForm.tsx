import type { UsherMovie } from '../model/usherSchedule';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';

const MAX_MINUTES = 60;

interface UsherMovieFormProps {
  movies: UsherMovie[];
  /** 영화명 → 입력 중인 글자 */
  values: ReadonlyMap<string, string>;
  /** 저장된 값과 다른 칸이 있음 */
  isDirty: boolean;
  isPending: boolean;
  onChange: (title: string, value: string) => void;
  onSubmit: () => void;
}

/** 파일에 나온 영화마다 마이너스 시간을 받는다. 빈칸이 있으면 저장할 수 없다 */
const UsherMovieForm = ({
  movies,
  values,
  isDirty,
  isPending,
  onChange,
  onSubmit,
}: UsherMovieFormProps) => {
  const missingCount = movies.filter(({ title }) => !values.get(title)).length;
  const canSave = isDirty && missingCount === 0 && !isPending;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) onSubmit();
      }}
    >
      <div>
        <h2 className="text-sm font-semibold text-gray-900">마이너스 시간</h2>
        <p className="mt-1 text-xs text-gray-500">
          퇴장시간 몇 분 전에 문을 여는지 적습니다. 저장하면 다음 파일에도 쓰입니다.
        </p>
      </div>
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
        {movies.map(({ title, isAdult, showCount }) => {
          const value = values.get(title) ?? '';
          return (
            <li key={title}>
              <label
                className={cn('flex items-center gap-3 px-3 py-2.5', !value && 'bg-warning-bg')}
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'break-anywhere block text-sm font-semibold',
                      isAdult ? 'text-red-600' : 'text-gray-900',
                    )}
                  >
                    {title}
                  </span>
                  <span className="text-xs text-gray-500">
                    {showCount}회{isAdult && ' · 청불'}
                    {!value && <span className="font-semibold text-warning"> · 입력 필요</span>}
                  </span>
                </span>
                <Input
                  aria-label={`${title} 마이너스 시간(분)`}
                  inputMode="numeric"
                  autoComplete="off"
                  className="w-16 shrink-0 bg-white text-right tabular-nums"
                  value={value}
                  disabled={isPending}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const text = e.target.value;
                    if (/^\d{0,2}$/.test(text) && Number(text) <= MAX_MINUTES) {
                      onChange(title, text);
                    }
                  }}
                />
                <span className="shrink-0 text-sm text-gray-500">분</span>
              </label>
            </li>
          );
        })}
      </ul>
      <Button type="submit" className="w-full" disabled={!canSave}>
        {isPending ? (
          <Spinner className="size-4" />
        ) : missingCount > 0 ? (
          `${missingCount}편을 더 입력해 주세요`
        ) : isDirty ? (
          '저장'
        ) : (
          '저장됨'
        )}
      </Button>
    </form>
  );
};

export default UsherMovieForm;
