import { format } from 'date-fns';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { useDeleteFilmMutation, useFilmsQuery } from '../api/queries';
import { FORMAT_LABELS, formatCookie, formatDuration } from '../model/film';
import { filterFilms } from '../model/settlement';

import DistributorInfo from './DistributorInfo';
import FilmDialog from './FilmDialog';
import HallChips from './HallChips';
import KdmCell from './KdmCell';
import SelectionBar from './SelectionBar';
import SettlementDialog from './SettlementDialog';
import WeeklyTag from './WeeklyTag';

import type { FilmDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete' | 'settlement'; film: FilmDTO };

/** Select 는 빈 값을 쓸 수 없다 */
const ALL = 'all';

const FilmManagement = () => {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'active' | 'ended'>('active');
  const [distributor, setDistributor] = useState('');
  const [weeklyOnly, setWeeklyOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<number>>(new Set());
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const filmsQuery = useFilmsQuery();
  const deleteMutation = useDeleteFilmMutation();
  const closeDialog = () => setDialog(null);

  const {
    films: allFilms = [],
    hall_count: hallCount = 0,
    distributors = [],
  } = filmsQuery.data ?? {};
  const today = format(new Date(), 'yyyy-MM-dd');
  const isEnded = tab === 'ended';
  const names = [...new Set(allFilms.map((film) => film.distributor).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, 'ko'),
  );
  const films = filterFilms(allFilms, {
    keyword: search,
    isEnded,
    // 고른 배급사가 목록에서 사라지면 전체를 보여준다
    distributor: names.includes(distributor) ? distributor : '',
    weeklyOnly,
  });
  // 걸러서 보이지 않는 영화는 선택에서 뺀다
  const selected = films.filter(({ id }) => selectedIds.has(id));
  const isAllSelected = films.length > 0 && selected.length === films.length;
  const clearSelection = () => setSelectedIds(new Set());
  const toggle = (id: number) => {
    const next = new Set(selected.map((film) => film.id));
    if (!next.delete(id)) next.add(id);
    setSelectedIds(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          aria-label="상영 상태"
          className="w-full sm:w-80"
          items={[
            { key: 'active', label: '상영 중·예정' },
            { key: 'ended', label: '상영 종료' },
          ]}
          value={tab}
          onChange={(next) => {
            setTab(next);
            clearSelection();
          }}
        />
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <SearchBox label="영화명·배급사 검색" value={search} onChange={setSearch} />
          <Button disabled={!filmsQuery.data} onClick={() => setDialog({ type: 'create' })}>
            <Plus className="size-4" />
            영화 추가
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-gray-700">총 {films.length}편</p>
        {names.length > 0 && (
          <Select
            value={names.includes(distributor) ? distributor : ALL}
            onValueChange={(value) => setDistributor(value === ALL ? '' : value)}
          >
            <SelectTrigger aria-label="배급사" size="sm" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>배급사 전체</SelectItem>
              {names.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button
          size="sm"
          variant={weeklyOnly ? 'default' : 'outline'}
          aria-pressed={weeklyOnly}
          onClick={() => setWeeklyOnly(!weeklyOnly)}
        >
          주정산만
        </Button>
      </div>

      {selected.length > 0 && (
        <SelectionBar
          films={selected}
          distributors={distributors}
          isEnded={isEnded}
          onClear={clearSelection}
        />
      )}

      <QueryState query={filmsQuery}>
        {films.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {allFilms.length === 0
              ? '등록된 영화가 없습니다.'
              : isEnded && !allFilms.some((film) => film.ended_on)
                ? '상영이 끝난 영화를 체크하고 상영 종료를 누르면 여기로 옮겨집니다.'
                : '조건에 맞는 영화가 없습니다.'}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label="전체 선택"
                      checked={isAllSelected ? true : selected.length > 0 ? 'indeterminate' : false}
                      onCheckedChange={() =>
                        isAllSelected
                          ? clearSelection()
                          : setSelectedIds(new Set(films.map(({ id }) => id)))
                      }
                    />
                  </TableHead>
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
                  <TableRow
                    key={film.id}
                    data-state={selectedIds.has(film.id) ? 'selected' : undefined}
                  >
                    <TableCell>
                      <Checkbox
                        aria-label={`${film.title} 선택`}
                        checked={selectedIds.has(film.id)}
                        onCheckedChange={() => toggle(film.id)}
                      />
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {film.release_date?.slice(2).replaceAll('-', '.') ?? '미정'}
                      {film.release_date !== null && film.release_date > today && (
                        <span className="block text-xs font-semibold text-mega-secondary">
                          예정
                        </span>
                      )}
                      {film.ended_on && (
                        <span className="block text-xs text-gray-600">
                          ~{film.ended_on.slice(2).replaceAll('-', '.')}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-80 min-w-60 whitespace-normal">
                      <p className="font-semibold">
                        {film.title}
                        <WeeklyTag
                          film={film}
                          className="ml-2"
                          onClick={() => setDialog({ type: 'settlement', film })}
                        />
                      </p>
                      <p className="text-xs text-gray-600">
                        {[film.kind, film.rating].filter(Boolean).join(' · ')}
                        {film.distributor && (
                          <>
                            {(film.kind || film.rating) && ' · '}
                            <DistributorInfo name={film.distributor} distributors={distributors} />
                          </>
                        )}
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
                      <HallChips hallCount={hallCount} sent={film.halls} />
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
          distributors={distributors}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'settlement' && (
        <SettlementDialog
          // 체크한 결과가 바로 보이게 최신 목록에서 다시 찾는다
          film={allFilms.find(({ id }) => id === dialog.film.id) ?? dialog.film}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="영화를 삭제하시겠습니까?"
          description={`'${dialog.film.title}'의 전송 현황, KDM, 정산 기록이 함께 삭제되며 되돌릴 수 없습니다.`}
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
