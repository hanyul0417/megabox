import { formatKoreanDate } from '../model/contract';

import type { ResignationDocumentDTO } from '../api/dto';

const formatOrDash = (date: string | null) => (date ? formatKoreanDate(date) : '-');

/** 사직서 내용. 제출하기 전에는 마지막 근무일과 사유가 비어 있다 */
const ResignationView = ({ document }: { document: ResignationDocumentDTO }) => {
  const { title, company, worker, resignation } = document;

  return (
    <article>
      <h1 className="text-center text-2xl font-bold text-gray-900">{title}</h1>
      <dl className="mt-6 grid grid-cols-[6.5rem_1fr] gap-y-2 rounded-xl bg-gray-50 p-4 text-[15px]">
        {[
          ['소속', company.name],
          ['성명', worker.name],
          ['생년월일', formatKoreanDate(worker.birth_date)],
          ['직급', resignation.position],
          ['연락처', worker.phone || '-'],
          ['입사일', formatOrDash(resignation.hire_date)],
          ...(resignation.last_work_date
            ? [['마지막 근무일', formatKoreanDate(resignation.last_work_date)]]
            : []),
        ].map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-gray-500">{label}</dt>
            <dd className="break-anywhere text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>
      {resignation.last_work_date && (
        <>
          <h2 className="mt-6 text-[15px] font-bold text-gray-900">사직 사유</h2>
          <p className="break-anywhere mt-1.5 text-[15px] leading-relaxed whitespace-pre-line text-gray-800">
            {resignation.reason}
          </p>
          <p className="mt-6 text-center text-[15px] leading-relaxed text-gray-900">
            본인은 위 사유로 {formatKoreanDate(resignation.last_work_date)}까지 근무하고 사직하고자
            하여 이 사직서를 제출합니다.
          </p>
        </>
      )}
    </article>
  );
};

export default ResignationView;
