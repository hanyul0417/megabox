import { useMemo, useState } from 'react';

import { useSaveUsherMoviesMutation, useUsherMoviesQuery } from '../api/queries';
import { listMovies } from '../model/usherSchedule';

import { buildUsherPages } from './printouts';

import type { ShowDTO } from '../api/dto';

/** 어셔 스케줄의 마이너스 시간 입력과 출력물. 모든 영화의 시간이 저장돼야 출력물이 나온다 */
export const useUsherPrintout = (shows: ShowDTO[] | undefined) => {
  /** 아직 저장하지 않은 입력 */
  const [drafts, setDrafts] = useState<ReadonlyMap<string, string>>(new Map());
  const saveMutation = useSaveUsherMoviesMutation();
  const moviesQuery = useUsherMoviesQuery();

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
    () => (isReady && shows ? buildUsherPages(shows, savedMinutes) : []),
    [isReady, shows, savedMinutes],
  );

  return {
    isReady,
    pages,
    moviesQuery,
    /** 새 파일을 올릴 때 부른다 */
    resetDrafts: () => setDrafts(new Map()),
    formProps: {
      movies,
      values,
      isDirty,
      isPending: saveMutation.isPending,
      onChange: (title: string, value: string) =>
        setDrafts((prev) => new Map(prev).set(title, value)),
      onSubmit: () =>
        saveMutation.mutate(
          movies.map(({ title }) => ({ title, minutes: Number(values.get(title)) })),
          { onSuccess: () => setDrafts(new Map()) },
        ),
    },
  };
};
