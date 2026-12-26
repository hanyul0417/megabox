import { FileSpreadsheet, Printer, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import {
  useSaveUsherMoviesMutation,
  useUploadUsherScheduleMutation,
  useUsherMoviesQuery,
} from '../api/queries';
import { buildDays, listMovies } from '../model/usherSchedule';

import HalfPagePrint from './HalfPagePrint';
import UsherMovieForm from './UsherMovieForm';
import UsherScheduleSheet from './UsherScheduleSheet';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';

const UsherScheduleManagement = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  /** 아직 저장하지 않은 입력 */
  const [drafts, setDrafts] = useState<ReadonlyMap<string, string>>(new Map());
  const uploadMutation = useUploadUsherScheduleMutation();
  const saveMutation = useSaveUsherMoviesMutation();
  const moviesQuery = useUsherMoviesQuery();

  const shows = uploadMutation.data;
  const savedMinutes = useMemo(
    () => new Map(moviesQuery.data?.map(({ title, minutes }) => [title, minutes])),
    [moviesQuery.data],
  );
  // 시간을 새로 넣어야 하는 영화를 맨 위에 둔다
  const movies = useMemo(
    () =>
      listMovies(shows ?? []).sort(
        (a, b) => Number(savedMinutes.has(a.title)) - Number(savedMinutes.has(b.title)),
      ),
    [shows, savedMinutes],
  );
  const values = new Map(
    movies.map(({ title }) => [title, drafts.get(title) ?? String(savedMinutes.get(title) ?? '')]),
  );
  const isDirty = movies.some(
    ({ title }) => values.get(title) !== String(savedMinutes.get(title) ?? ''),
  );
  const isReady =
    movies.length > 0 && !isDirty && movies.every(({ title }) => savedMinutes.has(title));

  const pages = useMemo(
    () =>
      isReady && shows
        ? buildDays(shows, savedMinutes).map((day) => ({
            key: day.date,
            content: <UsherScheduleSheet day={day} />,
          }))
        : [],
    [isReady, shows, savedMinutes],
  );

  const selectFile = (file?: File) => {
    if (!file || uploadMutation.isPending) return;
    setDrafts(new Map());
    uploadMutation.mutate(file);
  };

  const handleSave = () =>
    saveMutation.mutate(
      movies.map(({ title }) => ({ title, minutes: Number(values.get(title)) })),
      { onSuccess: () => setDrafts(new Map()) },
    );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        selectFile(e.dataTransfer.files[0]);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx"
        hidden
        onChange={(e) => {
          selectFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {!shows ? (
        <button
          type="button"
          disabled={uploadMutation.isPending}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex w-full flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-20 text-center transition-colors',
            'focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
            isDragging ? 'border-mega bg-mega/5' : 'border-gray-300 hover:bg-gray-50',
          )}
        >
          {uploadMutation.isPending ? (
            <Spinner />
          ) : (
            <>
              <Upload className="mb-1 size-5 text-mega-secondary" />
              <span className="text-sm font-semibold">
                상영시간표 엑셀을 선택하거나 끌어다 놓으세요
              </span>
              <span className="text-xs text-muted-foreground">xlsx 파일</span>
            </>
          )}
        </button>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto flex min-w-0 items-center gap-2 text-sm font-semibold text-gray-900">
              <FileSpreadsheet className="size-5 shrink-0 text-mega-secondary" />
              <span className="break-anywhere">{uploadMutation.variables?.name}</span>
            </p>
            <Button variant="outline" onClick={() => inputRef.current?.click()}>
              <Upload className="size-4" />
              다른 파일
            </Button>
            <Button disabled={!isReady} onClick={() => window.print()}>
              <Printer className="size-4" />
              출력
            </Button>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            {moviesQuery.isError ? (
              <div className="flex flex-col items-center gap-3 py-16 text-sm text-muted-foreground">
                저장된 시간을 불러오지 못했습니다.
                <Button variant="outline" size="sm" onClick={() => void moviesQuery.refetch()}>
                  다시 시도
                </Button>
              </div>
            ) : moviesQuery.isLoading ? (
              <div className="flex justify-center py-16">
                <Spinner />
              </div>
            ) : (
              <UsherMovieForm
                movies={movies}
                values={values}
                isDirty={isDirty}
                isPending={saveMutation.isPending}
                onChange={(title, value) => setDrafts((prev) => new Map(prev).set(title, value))}
                onSubmit={handleSave}
              />
            )}
            {isReady ? (
              <HalfPagePrint pages={pages} />
            ) : (
              <p className="rounded-xl bg-gray-50 px-4 py-24 text-center text-sm text-muted-foreground">
                모든 영화의 마이너스 시간을 저장하면 출력물이 만들어집니다.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UsherScheduleManagement;
