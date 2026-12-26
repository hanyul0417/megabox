import { Spinner } from '@/shared/components/ui/spinner';

const AdminLoading = () => (
  <div role="status" className="flex min-h-[60dvh] items-center justify-center text-mega">
    <Spinner className="size-6" />
    <span className="sr-only">불러오는 중</span>
  </div>
);

export default AdminLoading;
