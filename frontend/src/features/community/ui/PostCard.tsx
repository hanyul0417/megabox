import { Heart, MessageSquare, Pin, ImageIcon } from 'lucide-react';
import { memo } from 'react';

import { formatRelativeTime } from '../model/formatData';
import { stripRichText } from '../model/richText';

import type { CommunityPostDTO } from '../api/dto';

import { ROLE_STYLES } from '@/entities/user/model/role';
import { UserProfileTrigger } from '@/entities/user/ui/UserProfileCard';
import { getAvatarSrc, getUploadUrl } from '@/shared/lib/avatar';
import { cn } from '@/shared/lib/utils';

// 마크다운 이미지 구문 제거 (카드 미리보기용)
const STRIP_IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/g;
function stripMarkdownImages(text: string): string {
  return stripRichText(text).replace(STRIP_IMAGE_RE, '').replace(/\n{3,}/g, '\n\n').trim();
}

// 본문에서 첫 번째 인라인 이미지 URL 추출
const EXTRACT_IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/;
function extractFirstInlineImage(text: string): string | null {
  EXTRACT_IMAGE_RE.lastIndex = 0;
  const m = EXTRACT_IMAGE_RE.exec(text);
  return m ? m[2] : null;
}

// ── 카테고리 설정 ──────────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  공지: { label: '공지', dot: 'bg-red-500', badge: 'bg-red-50 text-red-700 border-red-200' },
  자유게시판: {
    label: '자유',
    dot: 'bg-navy-500',
    badge: 'bg-navy-50 text-navy-700 border-navy-200',
  },
  휴무신청: {
    label: '휴무신청',
    dot: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  근무교대: {
    label: '근무교대',
    dot: 'bg-green-500',
    badge: 'bg-green-50 text-green-700 border-green-200',
  },
};

const DEFAULT_CONFIG = {
  label: '기타',
  dot: 'bg-gray-400',
  badge: 'bg-gray-50 text-gray-600 border-gray-200',
};

interface PostCardProps {
  post: CommunityPostDTO;
  onClick: () => void;
  showCategory?: boolean;
}

export const PostCard = memo(({ post, onClick, showCategory = true }: PostCardProps) => {
  const config = CATEGORY_CONFIG[post.category] ?? DEFAULT_CONFIG;
  const likes = post.likes_count ?? 0;
  const comments = post.comments_count ?? post.comments?.length ?? 0;
  const isNotice = post.category === '공지';
  const profileImageUrl = getAvatarSrc(post.author_profile_image, post.author_gender);

  // 썸네일: 첨부 이미지 우선, 없으면 본문 인라인 이미지 (절대 URL로 변환)
  const attachmentThumb = post.attachments?.find((a) => a.is_image)?.url ?? null;
  const inlineThumb = attachmentThumb ? null : extractFirstInlineImage(post.content);
  const thumbUrl = getUploadUrl(attachmentThumb ?? inlineThumb);
  const previewText = stripMarkdownImages(post.content);

  return (
    <article
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      tabIndex={0}
      role="link"
      aria-label={post.title}
      className={cn(
        'group relative min-w-0 overflow-hidden rounded-2xl border bg-white shadow-sm',
        'cursor-pointer transition-[box-shadow,border-color] duration-150',
        'hover:border-gray-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
        isNotice ? 'border-red-200/70' : 'border-gray-200/70',
      )}
    >
      <div className="px-4 py-4 sm:px-5">
        {/* 상단: 카테고리 배지 + 작성 시간 */}
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {showCategory && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border',
                  config.badge,
                )}
              >
                {isNotice && <Pin className="size-2.5" />}
                {config.label}
              </span>
            )}
            {post.system_generated && (
              <span className="text-[10px] text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100">
                시스템
              </span>
            )}
          </div>
          <time className="shrink-0 text-xs text-gray-400 tabular-nums">{formatRelativeTime(post.created_at)}</time>
        </div>

        {/* 제목 + 썸네일 */}
        <div className="flex items-start gap-3 mb-1.5">
          <h3 className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-gray-900 line-clamp-2 transition-colors group-hover:text-mega sm:text-base">
            {post.title}
          </h3>
          {thumbUrl && (
            <div className="shrink-0 w-14 h-14 rounded-xl overflow-hidden border border-gray-100 bg-gray-50">
              <img src={thumbUrl} alt="썸네일" className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        {/* 내용 미리보기 (마크다운 제거) */}
        <p className="text-sm text-gray-500 leading-relaxed line-clamp-2 mb-3">
          {previewText || (thumbUrl ? (
            <span className="inline-flex items-center gap-1 text-gray-400">
              <ImageIcon className="size-3" />
              이미지 포함
            </span>
          ) : '')}
        </p>

        {/* 하단: 작성자 + 통계 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            {/* 아바타 + 이름 → 클릭 시 프로필 카드 */}
            <UserProfileTrigger
              userId={post.author_id}
              name={post.author_name}
              profileImage={post.author_profile_image}
              gender={post.author_gender}
              position={post.author_position}
              className="gap-2"
            >
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-mega-secondary/10 shrink-0 overflow-hidden">
                {profileImageUrl ? (
                  <img src={profileImageUrl} alt={post.author_name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px] font-bold text-mega-secondary">
                    {post.author_name.charAt(0)}
                  </span>
                )}
              </span>
              <span className="text-xs font-medium text-gray-700 truncate">{post.author_name}</span>
            </UserProfileTrigger>
            {post.author_position && (
              <>
                <span className="text-gray-300 text-xs shrink-0">·</span>
                <span
                  className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded-md font-medium shrink-0',
                    ROLE_STYLES[post.author_position] ?? 'bg-gray-100 text-gray-600',
                  )}
                >
                  {post.author_position}
                </span>
              </>
            )}
          </div>

          {/* 좋아요 + 댓글 */}
          <div className="flex items-center gap-3 shrink-0 ml-2">
            {likes > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-rose-400">
                <Heart className="size-3.5 fill-rose-400" />
                {likes}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-gray-400">
              <MessageSquare className="size-3.5" />
              {comments}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
});

PostCard.displayName = 'PostCard';
