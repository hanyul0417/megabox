import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  createPost,
  getCommunityPosts,
  getCommunityPostById,
  updatePost,
  movePost,
  deletePost,
  getComments,
  createComment,
  updateComment,
  deleteComment,
  getCategoryCounts,
  likePost,
  unlikePost,
  uploadAttachment,
  deleteAttachment,
  getPinnedPosts,
  pinPost,
  unpinPost,
  votePoll,
  confirmNotice,
  getNoticeConfirmations,
} from './service';

import type {
  GetCommunityPostsParams,
  GetPinnedPostsParams,
  CreatePostRequestDTO,
  CommunityCategoryDTO,
  CommunityPostDTO,
  CommentsResponseDTO,
  CategoryCountsResponse,
} from './dto';

// 쿼리키 팩토리
export const communityKeys = {
  posts: (params: GetCommunityPostsParams) => ['communityPosts', params] as const,
  post: (id: number) => ['communityPost', id] as const,
  pinned: (params: GetPinnedPostsParams) => ['communityPinned', params] as const,
  comments: (postId: number, page: number) => ['comments', postId, page] as const,
  confirmations: (postId: number) => ['communityConfirmations', postId] as const,
  categoryCounts: () => ['community', 'category-counts'] as const,
};

// 🔖 게시글
export function useCreatePostMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreatePostRequestDTO) => createPost(data),

    onSuccess: async () => {
      await queryClient.refetchQueries({
        queryKey: ['communityPosts'],
      });
      await queryClient.refetchQueries({
        queryKey: ['community', 'category-counts'],
      });
    },
  });
}

export const useCommunityPostsQuery = (params: GetCommunityPostsParams) => {
  return useQuery({
    queryKey: communityKeys.posts(params),
    queryFn: () => getCommunityPosts(params),
    staleTime: 1000 * 30,
    placeholderData: (prev) => prev,
  });
};

export function useCommunityPostDetailQuery(id: number | null) {
  return useQuery({
    queryKey: ['communityPost', id],
    queryFn: () => getCommunityPostById(id!),
    enabled: !!id,
  });
}

export function useUpdatePostMutation() {
  const queryClient = useQueryClient();

  return useMutation<CommunityPostDTO, Error, { id: number; data: Partial<CreatePostRequestDTO> }>({
    mutationFn: ({ id, data }) => updatePost(id, data),

    onSuccess: (variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['communityPost', variables.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['communityPosts'],
      });
    },
  });
}

// 게시판 이동 (관리자)
export function useMovePostMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, category }: { id: number; category: CommunityCategoryDTO }) =>
      movePost(id, category),
    onSuccess: (post) => {
      queryClient.setQueryData(communityKeys.post(post.id), post);
      void queryClient.invalidateQueries({ queryKey: ['communityPosts'] });
      void queryClient.invalidateQueries({ queryKey: ['communityPinned'] });
      // 게시판별 글 수와 홈의 최근 글
      void queryClient.invalidateQueries({ queryKey: ['community'] });
    },
  });
}

export function useDeletePostMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deletePost(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['communityPosts'] });
      void queryClient.invalidateQueries({ queryKey: ['communityPinned'] });
      void queryClient.invalidateQueries({
        queryKey: ['community', 'category-counts'],
      });
    },
  });
}

// 🔖 게시글 고정 (관리자)
export const usePinnedPostsQuery = (params: GetPinnedPostsParams) =>
  useQuery({
    queryKey: communityKeys.pinned(params),
    queryFn: () => getPinnedPosts(params),
    staleTime: 1000 * 30,
  });

export function useTogglePinMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, pinned }: { id: number; pinned: boolean }) =>
      pinned ? unpinPost(id) : pinPost(id),
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ['communityPinned'] });
      void queryClient.invalidateQueries({ queryKey: communityKeys.post(id) });
      void queryClient.invalidateQueries({ queryKey: ['communityPosts'] });
    },
  });
}

export const useCategoryCountsQuery = () => {
  return useQuery<CategoryCountsResponse>({
    queryKey: ['community', 'category-counts'],
    queryFn: () => getCategoryCounts(),
    staleTime: 1000 * 60,
  });
};

// 🔖 투표
export function useVoteMutation(postId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (optionIds: number[]) => votePoll(postId, optionIds),
    onSuccess: (poll) => {
      queryClient.setQueryData<CommunityPostDTO>(
        communityKeys.post(postId),
        (old) => old && { ...old, poll },
      );
    },
    // 그사이 마감됐거나 삭제됐을 수 있다
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: communityKeys.post(postId) });
    },
  });
}

// 🔖 공지 확인
export function useConfirmNoticeMutation(postId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => confirmNotice(postId),
    onSuccess: () => {
      queryClient.setQueryData<CommunityPostDTO>(
        communityKeys.post(postId),
        (old) => old && { ...old, confirmed_by_me: true },
      );
    },
  });
}

export const useNoticeConfirmationsQuery = (postId: number) =>
  useQuery({
    queryKey: communityKeys.confirmations(postId),
    queryFn: () => getNoticeConfirmations(postId),
  });

// 🔖 댓글
export const useCommentsQuery = (postId: number, page: number) =>
  useQuery<CommentsResponseDTO>({
    queryKey: ['comments', postId, page],
    queryFn: () => getComments(postId, page),
    placeholderData: (prev) => prev,
  });

export const useCreateCommentMutation = (postId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (content: string) => createComment(postId, { content }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['comments', postId],
      });
      // 게시글 댓글 수 업데이트
      void queryClient.invalidateQueries({
        queryKey: ['communityPost', postId],
      });
    },
  });
};

export function useUpdateCommentMutation(postId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, content }: { id: number; content: string }) => updateComment(id, content),

    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['comments', postId],
      });
    },
  });
}

export function useDeleteCommentMutation(postId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteComment(id),

    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['comments', postId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['communityPost', postId],
      });
    },
  });
}

// 🔖 첨부파일
export function useUploadAttachmentMutation(postId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => uploadAttachment(postId, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: communityKeys.post(postId) });
    },
  });
}

export function useDeleteAttachmentMutation(postId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (attachmentId: number) => deleteAttachment(attachmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: communityKeys.post(postId) });
      void queryClient.invalidateQueries({ queryKey: ['communityPosts'] });
    },
  });
}

// 🔖 좋아요 (낙관적 업데이트)
export function useLikePostMutation(postId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ liked }: { liked: boolean }) => (liked ? unlikePost(postId) : likePost(postId)),

    onMutate: async ({ liked }) => {
      await queryClient.cancelQueries({ queryKey: communityKeys.post(postId) });
      const prev = queryClient.getQueryData<CommunityPostDTO>(communityKeys.post(postId));

      queryClient.setQueryData<CommunityPostDTO>(communityKeys.post(postId), (old) => {
        if (!old) return old;
        return {
          ...old,
          liked_by_me: !liked,
          likes_count: (old.likes_count ?? 0) + (liked ? -1 : 1),
        };
      });

      return { prev };
    },

    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(communityKeys.post(postId), ctx.prev);
      }
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: communityKeys.post(postId) });
    },
  });
}
