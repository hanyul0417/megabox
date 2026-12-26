import type { HandoverAdminDTO } from '../api/dto';
import type { GetAuthorColor } from '../model/authorColors';

interface AuthorLegendProps {
  admins: HandoverAdminDTO[];
  getColor: GetAuthorColor;
}

/** 작성자별 색상 안내 — 이름이 나오지 않는 월간 달력에서만 쓴다 */
const AuthorLegend = ({ admins, getColor }: AuthorLegendProps) => (
  <ul aria-label="작성자 색상" className="flex flex-wrap gap-x-4 gap-y-2">
    {admins.map((admin) => (
      <li key={admin.id} className="flex items-center gap-1.5 text-xs text-gray-600">
        <span style={getColor(admin.id)} className="size-3 rounded-full" />
        {admin.name}
      </li>
    ))}
  </ul>
);

export default AuthorLegend;
