import { DAY_NAMES, formatHours, formatKoreanDate } from '../model/contract';

import type { ContractDocumentDTO } from '../api/dto';
import type { ReactNode } from 'react';

const Party = ({ title, rows }: { title: string; rows: [label: string, value: ReactNode][] }) => (
  <section className="min-w-0">
    <h2 className="text-sm font-bold text-gray-900">{title}</h2>
    <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-y-1.5 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-gray-500">{label}</dt>
          <dd className="break-anywhere text-gray-900">{value}</dd>
        </div>
      ))}
    </dl>
  </section>
);

/** 휴대폰에서 읽기 쉽게 보여주는 계약서. PDF 와 같은 내용을 쓴다 */
const ContractView = ({ document }: { document: ContractDocumentDTO }) => {
  const { title, intro, company, worker, articles, schedule } = document;

  return (
    <article className="space-y-6">
      <h1 className="text-center text-xl font-bold text-gray-900">{title}</h1>
      <div className="grid gap-5 rounded-xl bg-gray-50 p-4 sm:grid-cols-2">
        <Party
          title="사업주"
          rows={[
            ['사업체명', company.name],
            ['대표자', company.ceo],
            ['소재지', company.address],
            ['대표전화', company.phone],
          ]}
        />
        <Party
          title="근로자"
          rows={[
            ['성명', worker.name],
            ['생년월일', formatKoreanDate(worker.birth_date)],
            ['연락처', worker.phone],
            ...(worker.address ? ([['주소', worker.address]] as [string, string][]) : []),
          ]}
        />
      </div>

      {intro && <p className="text-[15px] leading-relaxed text-gray-800">{intro}</p>}
      {articles.map((article) => (
        <section key={article.no}>
          <h2 className="text-[15px] font-bold text-gray-900">
            {article.no} ({article.title})
          </h2>
          <div className="mt-1.5 space-y-2 text-[15px] leading-relaxed text-gray-800">
            {article.items.map((item) => (
              <div key={item.text} className={item.no ? 'flex gap-1.5' : undefined}>
                {item.no && <span className="shrink-0 tabular-nums">{item.no}</span>}
                <div className="min-w-0">
                  <p>{item.text}</p>
                  {item.notes.map((note) => (
                    <p key={note} className="mt-1 text-sm text-gray-600">
                      * {note}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section>
        {articles.length > 0 && (
          <h2 className="text-[15px] font-bold text-gray-900">[별첨] 근로계약기간 및 근로시간</h2>
        )}
        <dl className="mt-2 grid grid-cols-[6.5rem_1fr] gap-y-2 rounded-xl border border-gray-200 p-4 text-[15px]">
          <dt className="text-gray-500">근로계약기간</dt>
          <dd className="font-medium text-gray-900">
            {formatKoreanDate(schedule.start_date)}부터{' '}
            {schedule.end_date
              ? `${formatKoreanDate(schedule.end_date)}까지`
              : '(기간의 정함 없음)'}
          </dd>
          <dt className="text-gray-500">적용시작일</dt>
          <dd className="text-gray-900">{formatKoreanDate(schedule.effective_date)}</dd>
          <dt className="text-gray-500">주휴일</dt>
          <dd className="text-gray-900">
            {schedule.weekly_off === null ? '-' : `${DAY_NAMES[schedule.weekly_off]}요일`}
          </dd>
          <dt className="text-gray-500">1주 근로시간</dt>
          <dd className="text-gray-900">{formatHours(schedule.weekly_minutes)}</dd>
        </dl>
        <ul className="mt-3 divide-y divide-gray-100 rounded-xl border border-gray-200 text-sm">
          {schedule.days.map((day) => (
            <li key={day.day} className="flex gap-4 px-4 py-3 tabular-nums">
              <span className="w-5 shrink-0 font-bold text-gray-900">{DAY_NAMES[day.day]}</span>
              <span className="min-w-0 flex-1 text-gray-900">
                {day.start} ~ {day.end}
                <span className="block text-gray-500">
                  휴게 {day.break_start ? `${day.break_start} ~ ${day.break_end}` : '없음'}
                </span>
              </span>
              <span className="shrink-0 text-gray-700">{formatHours(day.minutes)}</span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
};

export default ContractView;
