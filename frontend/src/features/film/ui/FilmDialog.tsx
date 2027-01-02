import { useState, type ReactNode } from 'react';

import { useSaveFilmMutation } from '../api/queries';
import { formatDuration, parseDuration } from '../model/film';
import {
  findDistributor,
  formatSettlement,
  getSettlementValue,
  SETTLEMENT_OPTIONS,
} from '../model/settlement';

import DistributorInput from './DistributorInput';

import type {
  FilmDistributorDTO,
  FilmDTO,
  FilmSettlement,
  SaveFilmRequestDTO,
  ScreenFormat,
} from '../api/dto';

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
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Spinner } from '@/shared/components/ui/spinner';
import { Switch } from '@/shared/components/ui/switch';
import { Textarea } from '@/shared/components/ui/textarea';
import { cn } from '@/shared/lib/utils';

/** 고를 수 있지만 다른 값을 직접 적어도 된다 */
const KINDS = ['2D 자막', '2D 더빙', '2D', '3D 자막', '3D 더빙'];
const DEFAULT_SOUND = '5.0';
const MAX_SOUND = 10;
const RATINGS = ['전체', '12세', '15세', '청불', '미정'];
/** Select 는 빈 값을 쓸 수 없다 */
const NONE = 'none';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

const Field = ({ id, label, hint, error, className, children }: FieldProps) => (
  <div className={cn('min-w-0 space-y-1.5', className)}>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {(error ?? hint) && (
      <p className={cn('text-xs', error ? 'text-danger' : 'text-gray-500')}>{error ?? hint}</p>
    )}
  </div>
);

interface OptionSelectProps {
  id: string;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
}

const OptionSelect = ({ id, value, options, onChange }: OptionSelectProps) => (
  <Select value={value || NONE} onValueChange={(next) => onChange(next === NONE ? '' : next)}>
    <SelectTrigger id={id} className="w-full">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value={NONE}>선택 안 함</SelectItem>
      {options.map(([option, label]) => (
        <SelectItem key={option} value={option}>
          {label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

interface FilmDialogProps {
  /** 있으면 수정 */
  film?: FilmDTO;
  hallCount: number;
  distributors: FilmDistributorDTO[];
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const FilmDialog = ({ film, hallCount, distributors, onClose }: FilmDialogProps) => {
  const [form, setForm] = useState({
    release_date: film?.release_date ?? '',
    title: film?.title ?? '',
    file_title: film?.file_title ?? '',
    kind: film?.kind ?? '',
    rating: film?.rating ?? '',
    running: formatDuration(film?.running_seconds ?? null),
    ending: formatDuration(film?.ending_seconds ?? null),
    minus: String(film?.minus_minutes ?? ''),
    halls: film?.halls ?? [],
    sound: film?.sound ?? DEFAULT_SOUND,
    screen_format: film?.screen_format ?? '',
    cookie: String(film?.cookie_count ?? ''),
    has_kdm: film?.has_kdm ?? false,
    kdm_start: film?.kdm_start?.slice(0, 16) ?? '',
    kdm_end: film?.kdm_end?.slice(0, 16) ?? '',
    memo: film?.memo ?? '',
    distributor: film?.distributor ?? '',
    settlement: film?.settlement ?? ('' as FilmSettlement),
    settlement_day: film?.settlement_day ?? 0,
  });
  const saveMutation = useSaveFilmMutation();

  const set = (changes: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...changes }));

  const registered = findDistributor(distributors, form.distributor);
  const defaultSettlement = formatSettlement(
    registered?.settlement ?? 'monthly',
    registered?.settlement_day ?? 0,
  );
  const running = parseDuration(form.running);
  const ending = parseDuration(form.ending);
  const isKdmReversed =
    form.has_kdm && !!form.kdm_start && !!form.kdm_end && form.kdm_end <= form.kdm_start;
  const errors = {
    running: running === undefined ? '1:52:30 또는 112(분)처럼 적어 주세요.' : undefined,
    ending:
      ending === undefined
        ? '1:45:10 또는 105(분)처럼 적어 주세요.'
        : running && ending && ending > running
          ? '총시간보다 길 수 없습니다.'
          : undefined,
    kdm: isKdmReversed ? '만료는 시작보다 늦어야 합니다.' : undefined,
  };
  const canSave =
    form.title.trim() !== '' && !Object.values(errors).some(Boolean) && !saveMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const data: SaveFilmRequestDTO = {
      release_date: form.release_date || null,
      title: form.title,
      file_title: form.file_title,
      kind: form.kind,
      rating: form.rating,
      running_seconds: running ?? null,
      ending_seconds: ending ?? null,
      minus_minutes: form.minus === '' ? null : Number(form.minus),
      halls: form.halls,
      sound: form.sound === '' ? DEFAULT_SOUND : Number(form.sound).toFixed(1),
      screen_format: form.screen_format,
      cookie_count: form.cookie === '' ? null : Number(form.cookie),
      has_kdm: form.has_kdm,
      kdm_start: form.kdm_start || null,
      kdm_end: form.kdm_end || null,
      memo: form.memo,
      distributor: form.distributor,
      settlement: form.settlement,
      settlement_day: form.settlement_day,
    };
    saveMutation.mutate({ id: film?.id, data }, { onSuccess: onClose });
  };

  const toggleHall = (hall: number) =>
    set({
      halls: form.halls.includes(hall)
        ? form.halls.filter((each) => each !== hall)
        : [...form.halls, hall],
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{film ? '영화 수정' : '영화 추가'}</DialogTitle>
          <DialogDescription>영화명만 필수이고 나머지는 나중에 채워도 됩니다.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-6">
            <Field id="film-title" label="영화명" className="sm:col-span-4">
              <Input
                id="film-title"
                maxLength={200}
                value={form.title}
                onChange={(e) => set({ title: e.target.value })}
              />
            </Field>
            <Field
              id="film-release"
              label="개봉일(예정)"
              hint="비워 두면 미정"
              className="sm:col-span-2"
            >
              <Input
                id="film-release"
                type="date"
                max="2099-12-31"
                value={form.release_date}
                onChange={(e) => set({ release_date: e.target.value })}
              />
            </Field>
            <Field id="film-file" label="영화파일 제목" className="sm:col-span-6">
              <Input
                id="film-file"
                maxLength={300}
                spellCheck={false}
                value={form.file_title}
                onChange={(e) => set({ file_title: e.target.value })}
              />
            </Field>

            <Field
              id="film-running"
              label="총시간"
              error={errors.running}
              className="sm:col-span-2"
            >
              <Input
                id="film-running"
                placeholder="1:52:30"
                maxLength={7}
                aria-invalid={!!errors.running}
                value={form.running}
                onChange={(e) => set({ running: e.target.value })}
              />
            </Field>
            <Field
              id="film-ending"
              label="종료시간"
              hint="엔딩크레딧 시작"
              error={errors.ending}
              className="sm:col-span-2"
            >
              <Input
                id="film-ending"
                placeholder="1:45:10"
                maxLength={7}
                aria-invalid={!!errors.ending}
                value={form.ending}
                onChange={(e) => set({ ending: e.target.value })}
              />
            </Field>
            <Field
              id="film-minus"
              label="마이너스 시간(분)"
              hint="확인용"
              className="sm:col-span-2"
            >
              <Input
                id="film-minus"
                inputMode="numeric"
                autoComplete="off"
                value={form.minus}
                onChange={(e) => {
                  const text = e.target.value;
                  if (/^\d{0,2}$/.test(text) && Number(text) <= 60) set({ minus: text });
                }}
              />
            </Field>

            <Field id="film-kind" label="상영종류" className="sm:col-span-2">
              <Input
                id="film-kind"
                list="film-kinds"
                maxLength={50}
                value={form.kind}
                onChange={(e) => set({ kind: e.target.value })}
              />
              <datalist id="film-kinds">
                {KINDS.map((kind) => (
                  <option key={kind} value={kind} />
                ))}
              </datalist>
            </Field>
            <Field id="film-rating" label="관람등급" className="sm:col-span-2">
              <OptionSelect
                id="film-rating"
                value={form.rating}
                options={RATINGS.map((rating) => [rating, rating])}
                onChange={(rating) => set({ rating })}
              />
            </Field>
            <Field id="film-cookie" label="쿠키" className="sm:col-span-2">
              <OptionSelect
                id="film-cookie"
                value={form.cookie}
                options={[
                  ['0', '없음'],
                  ['1', '있음 (1개)'],
                  ['2', '있음 (2개)'],
                  ['3', '있음 (3개)'],
                ]}
                onChange={(cookie) => set({ cookie })}
              />
            </Field>

            <Field id="film-sound" label="사운드" className="sm:col-span-3">
              <Input
                id="film-sound"
                inputMode="decimal"
                autoComplete="off"
                placeholder={DEFAULT_SOUND}
                value={form.sound}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const text = e.target.value;
                  if (/^(\d{1,2}(\.\d?)?)?$/.test(text) && Number(text) <= MAX_SOUND) {
                    set({ sound: text });
                  }
                }}
              />
            </Field>
            <Field id="film-format" label="포맷" className="sm:col-span-3">
              <OptionSelect
                id="film-format"
                value={form.screen_format}
                options={[
                  ['scope', 'Scope'],
                  ['flat', 'Flat'],
                ]}
                onChange={(value) => set({ screen_format: value as ScreenFormat })}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="film-distributor" label="배급사" hint="목록에 없으면 직접 적어도 됩니다">
              <DistributorInput
                id="film-distributor"
                value={form.distributor}
                distributors={distributors}
                onChange={(distributor) => set({ distributor })}
              />
            </Field>
            <Field id="film-settlement" label="정산 방식" hint="이 영화만 다를 때 바꾸세요">
              <Select
                value={getSettlementValue(form) || NONE}
                onValueChange={(value) =>
                  set(
                    SETTLEMENT_OPTIONS.find((option) => option.value === value)?.changes ?? {
                      settlement: '',
                    },
                  )
                }
              >
                <SelectTrigger id="film-settlement" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>배급사 설정대로 · {defaultSettlement}</SelectItem>
                  {SETTLEMENT_OPTIONS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">전송된 상영관</legend>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: hallCount }, (_, i) => i + 1).map((hall) => (
                <Button
                  key={hall}
                  type="button"
                  size="sm"
                  variant={form.halls.includes(hall) ? 'default' : 'outline'}
                  aria-pressed={form.halls.includes(hall)}
                  onClick={() => toggleHall(hall)}
                >
                  {hall}관
                </Button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-3 rounded-xl border border-gray-200 p-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="film-kdm">KDM 있음</Label>
              <Switch
                id="film-kdm"
                checked={form.has_kdm}
                onCheckedChange={(has_kdm) => set({ has_kdm })}
              />
            </div>
            {form.has_kdm && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="film-kdm-start" label="시작">
                  <Input
                    id="film-kdm-start"
                    type="datetime-local"
                    max="2099-12-31T23:59"
                    value={form.kdm_start}
                    onChange={(e) => set({ kdm_start: e.target.value })}
                  />
                </Field>
                <Field id="film-kdm-end" label="만료" error={errors.kdm}>
                  <Input
                    id="film-kdm-end"
                    type="datetime-local"
                    max="2099-12-31T23:59"
                    aria-invalid={!!errors.kdm}
                    value={form.kdm_end}
                    onChange={(e) => set({ kdm_end: e.target.value })}
                  />
                </Field>
              </div>
            )}
          </div>

          <Field id="film-memo" label="메모">
            <Textarea
              id="film-memo"
              maxLength={1000}
              value={form.memo}
              onChange={(e) => set({ memo: e.target.value })}
            />
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : film ? '수정' : '추가'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default FilmDialog;
