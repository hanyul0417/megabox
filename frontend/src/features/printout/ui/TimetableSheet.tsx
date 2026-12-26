import { formatTime } from '../model/usherSchedule';

import SheetHeader from './SheetHeader';

import type { Timetable } from '../model/timetable';

import { cn } from '@/shared/lib/utils';

/** 회차 줄이 들어갈 높이, 한 줄의 최대 높이, 상영관 칸을 모두 합친 너비 (mm) */
const BODY_HEIGHT = 169;
const MAX_ROW_HEIGHT = 26;
const HALLS_WIDTH = 270;

/** 상영시간표 한 장 (A4 가로 전체) */
const TimetableSheet = ({ timetable }: { timetable: Timetable }) => {
  const { date, halls, roundCount } = timetable;
  const rowHeight = Math.min(MAX_ROW_HEIGHT, BODY_HEIGHT / roundCount);
  // 회차나 상영관이 많아져도 칸을 넘치지 않는 글자 크기
  const fontSize = Math.min(4.2, rowHeight * 0.2, (HALLS_WIDTH / halls.length) * 0.09);
  const gridTemplateColumns = `15mm repeat(${halls.length}, minmax(0, 1fr))`;

  return (
    <div className="flex h-full flex-col leading-none">
      <SheetHeader
        title="상영시간표"
        date={date}
        showCount={halls.reduce((total, hall) => total + hall.shows.length, 0)}
      />
      <div className="text-center tabular-nums" style={{ fontSize: `${fontSize}mm` }}>
        <div
          className="grid h-[8mm] items-center rounded-[1mm] bg-mega font-bold text-white"
          style={{ gridTemplateColumns }}
        >
          <span className="text-[3.2mm]">회차</span>
          {halls.map(({ name }) => (
            <span key={name} className="text-[4mm]">
              {name}
            </span>
          ))}
        </div>
        <div
          className="grid h-[8mm] items-center bg-mega-light font-bold text-mega"
          style={{ gridTemplateColumns }}
        >
          <span className="text-[3.2mm]">광고</span>
          {halls.map(({ name, adStart }) => (
            <span key={name} className="text-[4mm]">
              {formatTime(adStart)}
            </span>
          ))}
        </div>
        {Array.from({ length: roundCount }, (_, round) => (
          <div
            key={round}
            className="grid border-b border-gray-200"
            style={{ gridTemplateColumns, height: `${rowHeight}mm` }}
          >
            <span className="self-center text-[3.2mm] font-bold text-gray-600">
              {round + 1}회차
            </span>
            {halls.map(({ name, shows }) => {
              const show = shows[round];
              return (
                <div
                  key={name}
                  className={cn(
                    'flex min-w-0 flex-col items-center justify-center gap-[0.45em] border-l border-gray-200 px-[1.5mm]',
                    show?.is_dubbed && 'text-[#e00000]',
                  )}
                >
                  {show && (
                    <>
                      <span className="line-clamp-2 leading-[1.25] font-semibold tracking-tight break-keep">
                        {show.movie}
                      </span>
                      <span className="text-[1.1em] font-extrabold whitespace-nowrap">
                        {formatTime(show.start)} / {formatTime(show.end)}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default TimetableSheet;
