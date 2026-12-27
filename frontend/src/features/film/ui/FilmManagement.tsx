import { format } from 'date-fns';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { useDeleteFilmMutation, useFilmsQuery } from '../api/queries';
import { FORMAT_LABELS, formatCookie, formatDuration } from '../model/film';

import FilmDialog from './FilmDialog';
import KdmCell from './KdmCell';

import type { FilmDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { cn } from '@/shared/lib/utils';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete'; film: FilmDTO };

const FilmManagement = () => {
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const filmsQuery = useFilmsQuery();
  const deleteMutation = useDeleteFilmMutation();
  const closeDialog = () => setDialog(null);

  const { films: allFilms = [], hall_count: hallCount = 0 } = filmsQuery.data ?? {};
  const halls = Array.from({ length: hallCount }, (_, i) => i + 1);
  const today = format(new Date(), 'yyyy-MM-dd');
  const keyword = search.trim().toLowerCase();
  const films = allFilms.filter(({ title, file_title }) =>
    `${title}\n${file_title}`.toLowerCase().includes(keyword),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-700">총 {films.length}편</p>
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <SearchBox label="영화명·파일 제목 검색" value={search} onChange={setSearch} />
          <Button disabled={!filmsQuery.data} onClick={() => setDialog({ type: 'create' })}>
            <Plus className="size-4" />
            영화 추가
          </Button>
        </div>
      </div>

      <QueryState query={filmsQuery}>
        {films.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {allFilms.length > 0 ? '조건에 맞는 영화가 없습니다.' : '등록된 영화가 없습니다.'}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>개봉일</TableHead>
                  <TableHead>영화명 / 파일 제목</TableHead>
                  <TableHead>시간</TableHead>
                  <TableHead>상영관 전송</TableHead>
                  <TableHead>사운드 / 포맷</TableHead>
                  <TableHead>쿠키</TableHead>
                  <TableHead>KDM</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody className="[&_td]:py-2.5 [&_td]:text-gray-900">
                {films.map((film) => (
                  <TableRow key={film.id}>
                    <TableCell className="tabular-nums">
                      {film.release_date?.slice(2).replaceAll('-', '.') ?? '미정'}
                      {film.release_date !== null && film.release_date > today && (
                        <span className="block text-xs font-semibold text-mega-secondary">
                          예정
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-80 min-w-60 whitespace-normal">
                      <p className="font-semibold">{film.title}</p>
                      <p className="text-xs text-gray-500">
                        {[film.kind, film.rating].filter(Boolean).join(' · ')}
                      </p>
                      <p className="break-anywhere mt-0.5 text-xs text-gray-600">
                        {film.file_title}
                      </p>
                      {film.memo && (
                        <p className="break-anywhere mt-1.5 rounded-md bg-gray-50 px-2 py-1 text-xs whitespace-pre-line text-gray-700">
                          {film.memo}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 tabular-nums [&_dt]:text-gray-500">
                        <dt>총</dt>
                        <dd>{formatDuration(film.running_seconds) || '-'}</dd>
                        <dt>종료</dt>
                        <dd>{formatDuration(film.ending_seconds) || '-'}</dd>
                        <dt>마이너스</dt>
                        <dd>{film.minus_minutes === null ? '-' : `${film.minus_minutes}분`}</dd>
                      </dl>
                    </TableCell>
                    <TableCell>
                      <ul className="flex gap-1">
                        {halls.map((hall) => {
                          const isSent = film.halls.includes(hall);
                          return (
                            <li
                              key={hall}
                              aria-label={`${hall}관 ${isSent ? '전송됨' : '전송 안 됨'}`}
                              className={cn(
                                'flex size-6 items-center justify-center rounded-md text-xs font-semibold tabular-nums',
                                isSent ? 'bg-mega text-white' : 'bg-gray-100 text-gray-400',
                              )}
                            >
                              {hall}
                            </li>
                          );
                        })}
                      </ul>
                    </TableCell>
                    <TableCell>
                      <p>{film.sound}</p>
                      <p>{FORMAT_LABELS[film.screen_format]}</p>
                    </TableCell>
                    <TableCell>{formatCookie(film.cookie_count)}</TableCell>
                    <TableCell>
                      <KdmCell film={film} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${film.title} 수정`}
                        onClick={() => setDialog({ type: 'edit', film })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                        aria-label={`${film.title} 삭제`}
                        onClick={() => setDialog({ type: 'delete', film })}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryState>

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <FilmDialog
          film={dialog.type === 'edit' ? dialog.film : undefined}
          hallCount={hallCount}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="영화를 삭제하시겠습니까?"
          description={`'${dialog.film.title}'의 전송 현황과 KDM 정보가 함께 삭제되며 되돌릴 수 없습니다. 마이너스 시간은 남습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.film.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default FilmManagement;
