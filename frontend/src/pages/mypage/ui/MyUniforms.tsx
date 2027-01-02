import { useMyUniformsQuery } from '@/features/mypage';

const formatDate = (date: string) => date.replaceAll('-', '.');

const describe = ({ style, size }: { style: string; size: string | null }) =>
  [style, size].filter(Boolean).join(' ');

/** 내가 받은 유니폼. 유니폼을 입지 않는 직급은 기록이 있을 때만 보여준다 */
const MyUniforms = ({ position }: { position?: string }) => {
  const { data } = useMyUniformsQuery();
  if (!data) return null;
  const { holdings, returns } = data;
  const wearsUniform = position === '크루' || position === '리더';
  if (!wearsUniform && holdings.length + returns.length === 0) return null;

  return (
    <section aria-label="내 유니폼">
      <h2 className="text-[15px] font-bold text-gray-900">내 유니폼</h2>
      {holdings.length === 0 && (
        <p className="py-3.5 text-sm text-gray-500">가지고 있는 유니폼이 없습니다.</p>
      )}
      <ul className="grid gap-x-10 sm:grid-cols-2">
        {holdings.map((uniform) => (
          <li
            key={uniform.label}
            className="flex items-baseline justify-between gap-4 border-b border-gray-100 py-3.5"
          >
            <span className="text-sm text-gray-500">{uniform.label}</span>
            <span className="text-right text-[15px] font-medium text-gray-900">
              {describe(uniform)}
              {uniform.issued_on && (
                <span className="ml-2 text-xs font-normal text-gray-500">
                  {formatDate(uniform.issued_on)} 받음
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {returns.length > 0 && (
        <p className="mt-3 text-xs text-gray-500">
          반납:{' '}
          {returns
            .map((item) => `${item.label} ${describe(item)} (${formatDate(item.returned_on)})`)
            .join(', ')}
        </p>
      )}
    </section>
  );
};

export default MyUniforms;
