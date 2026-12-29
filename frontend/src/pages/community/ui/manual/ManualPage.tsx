import { useUserQuery } from '@/entities/user/api/queries';
import { hasAdminAccess } from '@/entities/user/model/role';
import { PostListPage } from '@/features/community/ui/PostListPage';

export default function ManualPage() {
  const { data: user } = useUserQuery();
  const canWrite = !!user && hasAdminAccess(user.position);

  return <PostListPage category="업무매뉴얼" canWrite={canWrite} fixedCategory="업무매뉴얼" />;
}
