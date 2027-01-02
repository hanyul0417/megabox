import { apiClient, axiosInstance } from '../../../shared/api/apiClients';

import type {
  AttachmentDTO,
  CategoryCountsResponse,
  CommentDTO,
  CommentsResponseDTO,
  CommunityCategoryDTO,
  CommunityPostDTO,
  CommunityPostListResponseDTO,
  CreateCommentRequestDTO,
  CreatePostRequestDTO,
  CreatePostResponseDTO,
  GetCommunityPostsParams,
  GetPinnedPostsParams,
  NoticeConfirmationsDTO,
  PinnedPostDTO,
  PollDTO,
  UserSearchResultDTO,
} from './dto';

// 🔖 게시글
export const createPost = (data: CreatePostRequestDTO) =>
  apiClient.post<CreatePostResponseDTO>({
    url: '/api/community/posts',
    data,
  });

export const getCommunityPosts = (params?: GetCommunityPostsParams) =>
  apiClient.get<CommunityPostListResponseDTO>({
    url: '/api/community/posts',
    params,
  });

export const getCommunityPostById = (id: number) =>
  apiClient.get<CommunityPostDTO>({
    url: `/api/community/posts/${id}`,
  });

export const updatePost = (id: number, data: Partial<CreatePostRequestDTO>) =>
  apiClient.patch<CommunityPostDTO>({
    url: `/api/community/posts/${id}`,
    data,
  });

// 게시판 이동 (관리자)
export const movePost = (id: number, category: CommunityCategoryDTO) =>
  apiClient.patch<CommunityPostDTO>({
    url: `/api/community/posts/${id}/category`,
    data: { category },
  });

export const deletePost = (id: number) =>
  apiClient.delete<{ success: boolean }>({
    url: `/api/community/posts/${id}`,
  });

// 🔖 투표 (빈 배열이면 취소)
export const votePoll = (postId: number, optionIds: number[]) =>
  apiClient.put<PollDTO>({
    url: `/api/community/posts/${postId}/vote`,
    data: { option_ids: optionIds },
  });

// 🔖 공지 확인
export const confirmNotice = (postId: number) =>
  apiClient.post<{ post_id: number; confirmed_by_me: boolean }>({
    url: `/api/community/posts/${postId}/confirm`,
  });

export const getNoticeConfirmations = (postId: number) =>
  apiClient.get<NoticeConfirmationsDTO>({
    url: `/api/community/posts/${postId}/confirmations`,
  });

// 🔖 게시글 고정 (관리자)
export const getPinnedPosts = (params?: GetPinnedPostsParams) =>
  apiClient.get<PinnedPostDTO[]>({
    url: '/api/community/posts/pinned',
    params,
  });

export const pinPost = (id: number) =>
  apiClient.post<{ post_id: number; is_pinned: boolean }>({
    url: `/api/community/posts/${id}/pin`,
  });

export const unpinPost = (id: number) =>
  apiClient.delete<{ post_id: number; is_pinned: boolean }>({
    url: `/api/community/posts/${id}/pin`,
  });

export const getCategoryCounts = () =>
  apiClient.get<CategoryCountsResponse>({
    url: '/api/community/category-counts',
  });

// 🔖 댓글
export const getComments = (postId: number, page = 1, pageSize = 10) =>
  apiClient.get<CommentsResponseDTO>({
    url: `/api/community/posts/${postId}/comments`,
    params: { page, page_size: pageSize },
  });

export const createComment = (postId: number, data: CreateCommentRequestDTO) =>
  apiClient.post<CommentDTO>({
    url: `/api/community/posts/${postId}/comments`,
    data,
  });

export const updateComment = (comment_id: number, content: string) =>
  apiClient.patch<CommentDTO>({
    url: `/api/community/comments/${comment_id}`,
    data: { content },
  });

export const deleteComment = (comment_id: number) =>
  apiClient.delete<{ success: boolean }>({
    url: `/api/community/comments/${comment_id}`,
  });

// 🔖 좋아요
export const likePost = (id: number) =>
  apiClient.post<{ likes_count: number; liked_by_me: boolean }>({
    url: `/api/community/posts/${id}/like`,
  });

export const unlikePost = (id: number) =>
  apiClient.delete<{ likes_count: number; liked_by_me: boolean }>({
    url: `/api/community/posts/${id}/like`,
  });

// 🔖 멘션 자동완성 유저 검색
export const searchUsersForMention = (q: string) =>
  apiClient.get<UserSearchResultDTO[]>({
    url: '/api/community/users/search',
    params: { q, limit: 10 },
  });

// 🔖 첨부파일
export const uploadAttachment = (postId: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return axiosInstance
    .post<AttachmentDTO>(`/api/community/posts/${postId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((res) => res.data);
};

export const deleteAttachment = (attachmentId: number) =>
  apiClient.delete<{ message: string }>({
    url: `/api/community/attachments/${attachmentId}`,
  });

// 🔖 인라인 이미지 업로드
export const uploadInlineImage = (file: File): Promise<{ url: string; filename: string }> => {
  const formData = new FormData();
  formData.append('file', file);
  return axiosInstance
    .post<{ url: string; filename: string }>('/api/community/images', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((res) => res.data);
};
