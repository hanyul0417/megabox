import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';

import { SHOWS_PER_LINE } from '../model/customerTimetable';
import { STORE_NAME } from '../model/store';
import { formatTime } from '../model/usherSchedule';

import type { CustomerMovie, CustomerTimetable } from '../model/customerTimetable';

import logo from '@/shared/assets/logo/Megabox_Logo_Indigo1.png';
import { cn } from '@/shared/lib/utils';

/** 영화 줄이 들어갈 높이, 한 줄의 최대 높이 (mm) */
const BODY_HEIGHT = 214;
const MAX_ROW_HEIGHT = 28;
/** 줄이 이보다 낮으면 제목을 두 줄로 쓸 수 없다 (mm) */
const TWO_LINE_TITLE_HEIGHT = 9;
/** 줄이 이보다 높으면 제목을 세 줄까지 쓴다 (mm) */
const THREE_LINE_TITLE_HEIGHT = 20;

/** 시작시간이 여러 줄인 영화는 줄 사이를 좁힌다 */
const getRowCount = ({ lines }: CustomerMovie) => (lines.length === 1 ? 1 : lines.length * 0.75);

const GRID = 'grid grid-cols-[53mm_16mm_13mm_minmax(0,1fr)] items-center';

const RATINGS = [
  { match: '전체', mark: 'ALL', label: '전체관람가', color: '#2f9e44' },
  { match: '12', mark: '12', label: '12세 이상', color: '#e0a800' },
  { match: '15', mark: '15', label: '15세 이상', color: '#e8710a' },
  { match: '청소년', mark: '19', label: '청소년관람불가', color: '#d6232a' },
];

interface RatingProps {
  rating: string;
  /** 색 표시의 크기 (mm) */
  size: number;
  /** 줄이 낮으면 색 표시만 보여준다 */
  isCompact: boolean;
}

const Rating = ({ rating, size, isCompact }: RatingProps) => {
  const known = RATINGS.find(({ match }) => rating.includes(match));
  if (!known) return <span className="text-center text-[2.8mm] font-semibold">{rating}</span>;
  return (
    <span className="flex flex-col items-center gap-[1.2mm]">
      <span
        className="flex shrink-0 items-center justify-center rounded-[1.4mm] font-extrabold text-white"
        style={{
          backgroundColor: known.color,
          width: `${size}mm`,
          height: `${size}mm`,
          fontSize: `${size * (known.mark.length > 2 ? 0.39 : 0.5)}mm`,
        }}
      >
        {known.mark}
      </span>
      {!isCompact && (
        <span className="text-[2.1mm] font-semibold tracking-tight whitespace-nowrap text-gray-600">
          {known.label}
        </span>
      )}
    </span>
  );
};

/** 고객에게 안내하는 타임테이블 한 장 (A4 세로 크기로 만들고, 인쇄할 때 A3 로 키운다). 색은 로고의 남보라색에 맞춘다 */
const CustomerTimetableSheet = ({ timetable }: { timetable: CustomerTimetable }) => {
  const { date, movies } = timetable;
  const day = parseISO(date);
  const rowHeight = Math.min(
    MAX_ROW_HEIGHT,
    BODY_HEIGHT / movies.reduce((total, movie) => total + getRowCount(movie), 0),
  );
  const isCompact = rowHeight < TWO_LINE_TITLE_HEIGHT;
  const titleSize = Math.min(4.6, rowHeight * (isCompact ? 0.44 : 0.34));
  const timeSize = Math.min(4.5, rowHeight * 0.5);

  const renderMovie = (movie: CustomerMovie) => (
    <li
      key={movie.key}
      className={`${GRID} border-b border-[#351f66]/15`}
      style={{ height: `${getRowCount(movie) * rowHeight}mm` }}
    >
      <p
        className={cn(
          'pr-[2mm] pl-[1.5mm] leading-[1.25] font-bold tracking-tight',
          isCompact ? 'truncate' : 'break-keep',
          !isCompact && (rowHeight < THREE_LINE_TITLE_HEIGHT ? 'line-clamp-2' : 'line-clamp-3'),
        )}
        style={{ fontSize: `${titleSize}mm` }}
      >
        {movie.title}
      </p>
      <Rating
        rating={movie.rating}
        size={Math.min(7, rowHeight * (isCompact ? 0.7 : 0.45))}
        isCompact={isCompact}
      />
      <div className="space-y-[1mm] text-center font-semibold break-keep">
        <p className="text-[3.2mm] text-gray-700 tabular-nums">{movie.duration}분</p>
        <p className="line-clamp-2 text-[2.2mm] tracking-tight text-gray-500">{movie.kind}</p>
      </div>
      <div
        className="grid font-extrabold text-[#351f66] tabular-nums"
        style={{
          gridTemplateColumns: `repeat(${SHOWS_PER_LINE}, minmax(0, 1fr))`,
          gridAutoRows: `${(getRowCount(movie) * rowHeight) / movie.lines.length}mm`,
          fontSize: `${timeSize}mm`,
        }}
      >
        {movie.lines.flat().map((start, index) => (
          <span key={index} className="flex items-center justify-center">
            {formatTime(start)}
          </span>
        ))}
      </div>
    </li>
  );

  return (
    <div className="flex h-full flex-col leading-none">
      <header className="flex h-[19mm] shrink-0 items-start justify-between">
        <div className="flex items-center gap-[3mm]">
          <img src={logo} alt="MEGABOX" className="h-[10mm] w-auto" />
          <strong className="text-[6.4mm] font-extrabold tracking-tight text-[#351f66]">
            {STORE_NAME}
          </strong>
        </div>
        <div className="flex h-[10mm] items-center gap-[2.5mm] text-[#351f66]">
          <span className="text-[3.6mm] font-semibold">{format(day, 'yyyy년')}</span>
          <strong className="text-[7.6mm] font-extrabold tracking-tight">
            {format(day, 'M월 d일')}
          </strong>
          <span className="rounded-[1.5mm] bg-[#351f66] px-[3mm] py-[1.8mm] text-[4mm] font-bold text-white">
            {format(day, 'EEEE', { locale: ko })}
          </span>
        </div>
      </header>

      <div
        className={`${GRID} h-[8mm] shrink-0 rounded-[1.5mm] bg-[#351f66] text-[3.1mm] font-bold text-white`}
      >
        <span className="pl-[1.5mm]">영화명</span>
        <span className="text-center">관람등급</span>
        <span className="text-center">상영시간</span>
        <span className="text-center">시작시간</span>
      </div>
      <ul>{movies.map(renderMovie)}</ul>

      <footer className="mt-auto flex h-[36mm] shrink-0 items-center gap-[5mm] rounded-[2mm] bg-[#f3f0f9] px-[5mm]">
        <div className="flex shrink-0 flex-col items-center gap-[2mm] text-[#351f66]">
          <span className="flex size-[11mm] items-center justify-center rounded-[2mm] bg-[#351f66] text-[8mm] font-extrabold text-white">
            P
          </span>
          <strong className="text-[3.6mm] font-extrabold">주차 안내</strong>
        </div>
        <ul className="space-y-[2.6mm] text-[3.9mm] font-medium text-gray-800">
          <li>
            주차등록은 <strong className="font-extrabold">매점/카페 직원</strong>을 통해 하실 수
            있습니다.
          </li>
          <li>
            주차등록 시 <strong className="font-extrabold">3시간 할인</strong>되며, 이후{' '}
            <strong className="font-extrabold">10분당 1,000원</strong>이 발생합니다.
          </li>
          <li className="font-bold text-[#d6232a]">
            주차등록 없이 출차하신 경우 어떠한 사유라도 환불이 불가합니다.
          </li>
          <li>주차시스템은 건물 규정에 따르고 있으며, 메가박스 {STORE_NAME}점과는 무관합니다.</li>
        </ul>
      </footer>
    </div>
  );
};

export default CustomerTimetableSheet;
