import { Link } from 'react-router';

import { ADMIN_BRAND } from '../model/brand';

import { ADMIN_ROUTES } from '@/shared/constants/routes';

const AdminBrand = () => (
  <Link
    to={ADMIN_ROUTES.DASHBOARD}
    className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
  >
    <svg viewBox="0 0 32 32" aria-hidden className="size-8 shrink-0">
      <rect width="32" height="32" rx="8" className="fill-mega" />
      <rect x="8" y="8" width="7" height="16" rx="2" className="fill-ice" />
      <rect x="17" y="8" width="7" height="7" rx="2" fill="#fff" />
      <rect x="17" y="17" width="7" height="7" rx="2" fill="#fff" fillOpacity="0.45" />
    </svg>
    <span className="flex min-w-0 flex-col leading-tight">
      <span className="text-[15px] font-bold text-gray-900">{ADMIN_BRAND.name}</span>
      {ADMIN_BRAND.store && (
        <span className="truncate text-xs text-gray-500">{ADMIN_BRAND.store}</span>
      )}
    </span>
  </Link>
);

export default AdminBrand;
