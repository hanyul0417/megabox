import { BarChart3, Heart, MessageSquare } from 'lucide-react';
import { memo } from 'react';

import { formatRelativeTime } from '../model/formatData';
import { stripRichText } from '../model/richText';

import type { CommunityPostDTO } from '../api/dto';

import { UserProfileTrigger } from '@/entities/user/ui/UserProfileCard';
import { getAvatarSrc, getUploadUrl } from '@/shared/lib/avatar';

// 마크다운 이미지 구문 제거 (카드 미리보기용)
const STRIP_IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/g;
function stripMarkdownImages(text: string): string {
  return stripRichText(text)
    .replace(STRIP_IMAGE_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// 본문에서 첫 번째 인라인 이미지 URL 추출
const EXTRACT_IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/;
function extractFirstInlineImage(text: string): string | null {
  EXTRACT_IMAGE_RE.lastIndex = 0;
  const m = EXTRACT_IMAGE_RE.exec(text);
  return m ? m[2] : null;
}

// ── 카테고리 설정 ──────────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<string, { label: string; text: string }> = {
  공지: { label: '공지', text: 'text-red-600' },
  자유게시판: { label: '자유', text: 'text-mega' },
  휴무신청: { label: '휴무신청', text: 'text-sky-700' },
  근무교대: { label: '근무교대', text: 'text-green-600' },
  업무매뉴얼: { label: '매뉴얼', text: 'text-navy-700' },
};

const DEFAULT_CONFIG = { label: '기타', text: 'text-gray-500' };

interface PostCardProps {
  post: CommunityPostDTO;
  onClick: () => void;
  showCategory?: boolean;
}

export const PostCard = memo(({ post, onClick, showCategory = true }: PostCardProps) => {
  const config = CATEGORY_CONFIG[post.category] ?? DEFAULT_CONFIG;
  const likes = post.likes_count ?? 0;
  const comments = post.comments_count ?? post.comments?.length ?? 0;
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
      className="group min-w-0 cursor-pointer px-4 py-5 transition-colors duration-150 hover:bg-gray-50 focus-visible:bg-mega-soft focus-visible:outline-none active:bg-gray-100 sm:px-6"
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          {(showCategory || post.system_generated) && (
            <p className="mb-1 flex items-center gap-2 text-[13px] font-semibold">
              {showCategory && <span className={config.text}>{config.label}</span>}
              {post.system_generated && <span className="font-normal text-gray-400">시스템</span>}
            </p>
          )}
          <h3 className="line-clamp-2 text-[17px] leading-snug font-semibold text-gray-900 group-hover:text-mega">
            {post.title}
          </h3>
          {previewText && (
            <p className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-gray-600">
              {previewText}
            </p>
          )}
        </div>
        {thumbUrl && (
          <img
            src={thumbUrl}
            alt=""
            className="size-20 shrink-0 rounded-xl bg-gray-100 object-cover"
          />
        )}
      </div>

      {/* 작성자 + 통계 */}
      <div className="mt-3 flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-2 text-[13px]">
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
                <img
                  src={profileImageUrl}
                  alt={post.author_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[10px] font-bold text-mega-secondary">
                  {post.author_name.charAt(0)}
                </span>
              )}
            </span>
            <span className="truncate font-medium text-gray-700">{post.author_name}</span>
          </UserProfileTrigger>
          {post.author_position && (
            <span className="shrink-0 text-gray-500">{post.author_position}</span>
          )}
          <time className="shrink-0 text-gray-400 tabular-nums">
            {formatRelativeTime(post.created_at)}
          </time>
        </div>

        {/* 좋아요 + 댓글 */}
        <div className="flex items-center gap-3 shrink-0 ml-2">
          {likes > 0 && (
            <span className="inline-flex items-center gap-1 text-[13px] text-rose-500">
              <Heart className="size-4 fill-rose-400 text-rose-400" />
              {likes}
            </span>
          )}
          {post.has_poll && (
            <span className="inline-flex items-center gap-1 text-[13px] text-mega">
              <BarChart3 className="size-4" />
              투표
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[13px] text-gray-500">
            <MessageSquare className="size-4" />
            {comments}
          </span>
        </div>
      </div>
    </article>
  );
});

PostCard.displayName = 'PostCard';
