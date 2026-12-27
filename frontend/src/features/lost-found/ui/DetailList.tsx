interface DetailListProps {
  /** 값이 비어 있으면 '-' 로 보여준다 */
  rows: readonly (readonly [label: string, value: string])[];
}

const DetailList = ({ rows }: DetailListProps) => (
  <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-[15px]">
    {rows.map(([label, value]) => (
      <div key={label} className="contents">
        <dt className="text-gray-500">{label}</dt>
        <dd className="break-anywhere whitespace-pre-wrap text-gray-900">{value || '-'}</dd>
      </div>
    ))}
  </dl>
);

export default DetailList;
