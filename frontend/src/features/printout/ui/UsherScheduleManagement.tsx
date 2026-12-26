import { useMemo, useState } from 'react';

import {
  useSaveUsherMoviesMutation,
  useUploadShowsMutation,
  useUsherMoviesQuery,
} from '../api/queries';
import { buildDays, listMovies } from '../model/usherSchedule';

import PagePrint from './PagePrint';
import ShowFileFrame from './ShowFileFrame';
import UsherMovieForm from './UsherMovieForm';
import UsherScheduleSheet from './UsherScheduleSheet';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';

const UsherScheduleManagement = () => {
  /** 아직 저장하지 않은 입력 */
  const [drafts, setDrafts] = useState<ReadonlyMap<string, string>>(new Map());
  const uploadMutation = useUploadShowsMutation();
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

  const handleSave = () =>
    saveMutation.mutate(
      movies.map(({ title }) => ({ title, minutes: Number(values.get(title)) })),
      { onSuccess: () => setDrafts(new Map()) },
    );

  return (
    <ShowFileFrame
      fileName={shows && uploadMutation.variables?.name}
      isPending={uploadMutation.isPending}
      isReady={isReady}
      onSelect={(file) => {
        setDrafts(new Map());
        uploadMutation.mutate(file);
      }}
    >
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
          <PagePrint copies={2} pages={pages} />
        ) : (
          <p className="rounded-xl bg-gray-50 px-4 py-24 text-center text-sm text-muted-foreground">
            모든 영화의 마이너스 시간을 저장하면 출력물이 만들어집니다.
          </p>
        )}
      </div>
    </ShowFileFrame>
  );
};

export default UsherScheduleManagement;
