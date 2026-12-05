import { Pin, PinOff } from 'lucide-react';
import { toast } from 'sonner';

import { usePinnedPostsQuery, useTogglePinMutation } from '../api/queries';
import { formatRelativeTime } from '../model/formatData';

import { cn } from '@/shared/lib/utils';

const CATEGORY_BADGE: Record<string, { label: string; className: string }> = {
  공지: { label: '공지', className: 'bg-red-50 text-red-700 border-red-200' },
  자유게시판: { label: '자유', className: 'bg-navy-50 text-navy-700 border-navy-200' },
  휴무신청: { label: '휴무신청', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  근무교대: { label: '근무교대', className: 'bg-green-50 text-green-700 border-green-200' },
};

interface PinnedPostListProps {
  category?: string;
  excludeSystem?: boolean;
  showCategory?: boolean;
  isAdmin: boolean;
  onClickPost: (id: number) => void;
}

/**
 * 상단 고정 게시글 목록 — 제목만 한 줄씩 노출 (최대 5개)
 * 관리자는 목록에서 바로 고정 해제 가능
 */
export function PinnedPostList({
  category,
  excludeSystem,
  showCategory = true,
  isAdmin,
  onClickPost,
}: PinnedPostListProps) {
  const { data: pinned = [] } = usePinnedPostsQuery({
    category,
    exclude_system: excludeSystem || undefined,
  });
  const toggleMutation = useTogglePinMutation();

  if (pinned.length === 0) return null;

  const handleUnpin = async (id: number) => {
    try {
      await toggleMutation.mutateAsync({ id, pinned: true });
      toast.success('고정이 해제되었습니다.');
    } catch {
      toast.error('고정 해제에 실패했습니다.');
    }
  };

  return (
    <section
      aria-label="고정 게시글"
      className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
    >
      <ul className="divide-y divide-gray-50">
        {pinned.map((post) => {
          const badge = CATEGORY_BADGE[post.category];
          return (
            <li key={post.id} className="flex items-center gap-2 pl-4 pr-2">
              <Pin className="size-3.5 shrink-0 fill-mega text-mega" aria-hidden />
              <button
                type="button"
                onClick={() => onClickPost(post.id)}
                className="flex min-w-0 flex-1 items-center gap-2 py-3 text-left"
              >
                {showCategory && badge && (
                  <span
                    className={cn(
                      'shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                      badge.className,
                    )}
                  >
                    {badge.label}
                  </span>
                )}
                <span className="truncate text-sm font-semibold text-gray-900 hover:underline">
                  {post.title}
                </span>
                <span className="ml-auto hidden shrink-0 text-[11px] text-gray-400 sm:inline">
                  {post.author_name} · {formatRelativeTime(post.created_at)}
                </span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => void handleUnpin(post.id)}
                  disabled={toggleMutation.isPending}
                  aria-label={`"${post.title}" 고정 해제`}
                  title="고정 해제"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40"
                >
                  <PinOff className="size-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
