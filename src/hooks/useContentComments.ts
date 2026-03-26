import { Alert } from "react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createCommentReaction,
  deleteCommentReaction,
  getCommentReplies,
  getComments,
  updateCommentReaction,
  type CommentItem,
} from "../api/comment";
import { getCurrentProfile, type CurrentProfile } from "../api/profile";
import type { ArticleReaction } from "../components/ArticleCard";
import type { CommentCardProps } from "../components/CommentCard";
import type { MoreOptionAnchor } from "../components/MoreOptionButton";
import {
  dedupeComments,
  findCommentById,
  flattenCommentThread,
  mapCommentItem,
  removeCommentFromCollections,
  updateCommentInCollections,
} from "../utils/comment-thread";

type UseContentCommentsOptions = {
  contentId: number | null;
  enabled?: boolean;
  onCommentCountChange?: (delta: number) => void;
  onCommentMorePress?: (
    comment: CommentCardProps,
    anchor: MoreOptionAnchor,
  ) => void;
  onReplyPress?: (comment: CommentCardProps) => void;
};

export function useContentComments({
  contentId,
  enabled = true,
  onCommentCountChange,
  onCommentMorePress,
  onReplyPress,
}: UseContentCommentsOptions) {
  const isMountedRef = useRef(true);
  const loadingMoreRef = useRef(false);
  const loadingRepliesRef = useRef(new Set<number>());
  const rootCommentsRef = useRef<CommentCardProps[]>([]);
  const repliesByParentIdRef = useRef<Record<number, CommentCardProps[]>>({});
  const replyCursorByParentIdRef = useRef<Record<number, string | null>>({});
  const expandedReplyIdsRef = useRef<Set<number>>(new Set());

  const [currentProfile, setCurrentProfile] = useState<CurrentProfile | null>(
    null,
  );
  const [rootComments, setRootComments] = useState<CommentCardProps[]>([]);
  const [repliesByParentId, setRepliesByParentId] = useState<
    Record<number, CommentCardProps[]>
  >({});
  const [expandedReplyIds, setExpandedReplyIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [replyCursorByParentId, setReplyCursorByParentId] = useState<
    Record<number, string | null>
  >({});
  const [loadingRepliesByParentId, setLoadingRepliesByParentId] = useState<
    Record<number, boolean>
  >({});
  const [commentCursor, setCommentCursor] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isListScrollEnabled, setIsListScrollEnabled] = useState(true);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    rootCommentsRef.current = rootComments;
  }, [rootComments]);

  useEffect(() => {
    repliesByParentIdRef.current = repliesByParentId;
  }, [repliesByParentId]);

  useEffect(() => {
    replyCursorByParentIdRef.current = replyCursorByParentId;
  }, [replyCursorByParentId]);

  useEffect(() => {
    expandedReplyIdsRef.current = expandedReplyIds;
  }, [expandedReplyIds]);

  const resetThread = useCallback(() => {
    setRootComments([]);
    setRepliesByParentId({});
    setExpandedReplyIds(new Set());
    setReplyCursorByParentId({});
    setLoadingRepliesByParentId({});
    setCommentCursor(null);
    setIsListScrollEnabled(true);
  }, []);

  const applyInitialCommentPayload = useCallback(
    (comments: CommentItem[], cursor: string | null) => {
      setRootComments(dedupeComments(comments.map(mapCommentItem)));
      setCommentCursor(cursor);
      setRepliesByParentId({});
      setExpandedReplyIds(new Set());
      setReplyCursorByParentId({});
      setLoadingRepliesByParentId({});
    },
    [],
  );

  const refresh = useCallback(async () => {
    if (!contentId) {
      return;
    }

    setIsRefreshing(true);

    try {
      const [comments, profile] = await Promise.all([
        getComments(contentId),
        getCurrentProfile(),
      ]);

      if (!isMountedRef.current) {
        return;
      }

      applyInitialCommentPayload(comments.comments, comments.cursor);
      setCurrentProfile(profile);
    } catch (error) {
      Alert.alert(
        "Khong the lam moi binh luan",
        error instanceof Error ? error.message : "Vui long thu lai.",
      );
    } finally {
      if (isMountedRef.current) {
        setIsRefreshing(false);
      }
    }
  }, [applyInitialCommentPayload, contentId]);

  useEffect(() => {
    if (!enabled || !contentId) {
      resetThread();
      return;
    }

    let isCancelled = false;

    setIsInitialLoading(true);

    const loadInitialData = async () => {
      const [commentsResult, profileResult] = await Promise.allSettled([
        getComments(contentId),
        getCurrentProfile(),
      ]);

      if (!isMountedRef.current || isCancelled) {
        return;
      }

      if (commentsResult.status === "fulfilled") {
        applyInitialCommentPayload(
          commentsResult.value.comments,
          commentsResult.value.cursor,
        );
      } else {
        resetThread();
        Alert.alert(
          "Khong the tai binh luan",
          commentsResult.reason instanceof Error
            ? commentsResult.reason.message
            : "Vui long thu lai.",
        );
      }

      if (profileResult.status === "fulfilled") {
        setCurrentProfile(profileResult.value);
      }

      setIsInitialLoading(false);
    };

    void loadInitialData();

    return () => {
      isCancelled = true;
    };
  }, [applyInitialCommentPayload, contentId, enabled, resetThread]);

  const loadMoreComments = useCallback(async () => {
    if (!contentId || !commentCursor || loadingMoreRef.current) {
      return;
    }

    loadingMoreRef.current = true;
    setIsLoadingMore(true);

    try {
      const response = await getComments(contentId, commentCursor);

      if (!isMountedRef.current) {
        return;
      }

      setRootComments((currentComments) =>
        dedupeComments([
          ...currentComments,
          ...response.comments.map(mapCommentItem),
        ]),
      );
      setCommentCursor(response.cursor);
    } catch (error) {
      Alert.alert(
        "Khong the tai them binh luan",
        error instanceof Error ? error.message : "Vui long thu lai.",
      );
    } finally {
      loadingMoreRef.current = false;

      if (isMountedRef.current) {
        setIsLoadingMore(false);
      }
    }
  }, [commentCursor, contentId]);

  const loadReplies = useCallback(async (commentId: number, cursor?: string | null) => {
    if (loadingRepliesRef.current.has(commentId)) {
      return;
    }

    loadingRepliesRef.current.add(commentId);
    setLoadingRepliesByParentId((currentValue) => ({
      ...currentValue,
      [commentId]: true,
    }));

    try {
      const response = await getCommentReplies(commentId, cursor ?? undefined);

      if (!isMountedRef.current) {
        return;
      }

      const mappedReplies = response.comments.map(mapCommentItem);

      setRepliesByParentId((currentReplies) => ({
        ...currentReplies,
        [commentId]: dedupeComments([
          ...(currentReplies[commentId] ?? []),
          ...mappedReplies,
        ]),
      }));
      setReplyCursorByParentId((currentValue) => ({
        ...currentValue,
        [commentId]: response.cursor,
      }));
      setExpandedReplyIds((currentValue) => {
        const nextValue = new Set(currentValue);
        nextValue.add(commentId);
        return nextValue;
      });

      if (mappedReplies.length === 0 && !response.cursor) {
        const updatedCollections = updateCommentInCollections(
          rootCommentsRef.current,
          repliesByParentIdRef.current,
          commentId,
          (comment) => ({
            ...comment,
            hasChildComment: false,
          }),
        );

        setRootComments(updatedCollections.rootComments);
        setRepliesByParentId(updatedCollections.repliesByParentId);
      }
    } catch (error) {
      Alert.alert(
        "Khong the tai cau tra loi",
        error instanceof Error ? error.message : "Vui long thu lai.",
      );
    } finally {
      loadingRepliesRef.current.delete(commentId);

      if (isMountedRef.current) {
        setLoadingRepliesByParentId((currentValue) => ({
          ...currentValue,
          [commentId]: false,
        }));
      }
    }
  }, []);

  const handleToggleRepliesPress = useCallback(
    (commentId: number) => {
      const isExpanded = expandedReplyIdsRef.current.has(commentId);
      const cursor = replyCursorByParentIdRef.current[commentId];
      const hasLoadedReplies =
        (repliesByParentIdRef.current[commentId]?.length ?? 0) > 0;

      if (!isExpanded) {
        if (!hasLoadedReplies) {
          void loadReplies(commentId);
          return;
        }

        setExpandedReplyIds((currentValue) => {
          const nextValue = new Set(currentValue);
          nextValue.add(commentId);
          return nextValue;
        });
        return;
      }

      if (cursor) {
        void loadReplies(commentId, cursor);
        return;
      }

      setExpandedReplyIds((currentValue) => {
        const nextValue = new Set(currentValue);
        nextValue.delete(commentId);
        return nextValue;
      });
    },
    [loadReplies],
  );

  const handleCommentReactionPress = useCallback(async (commentId: number) => {
    const targetComment = findCommentById(
      rootCommentsRef.current,
      repliesByParentIdRef.current,
      commentId,
    );

    if (!targetComment) {
      return;
    }

    const previousReaction = targetComment.reaction;
    const nextReaction = previousReaction === null ? "like" : null;
    const updatedCollections = updateCommentInCollections(
      rootCommentsRef.current,
      repliesByParentIdRef.current,
      commentId,
      (comment) => ({
        ...comment,
        reaction: nextReaction,
      }),
    );

    setRootComments(updatedCollections.rootComments);
    setRepliesByParentId(updatedCollections.repliesByParentId);

    try {
      if (previousReaction === null) {
        await createCommentReaction(commentId, "like");
      } else {
        await deleteCommentReaction(commentId);
      }
    } catch (error) {
      const rollbackCollections = updateCommentInCollections(
        updatedCollections.rootComments,
        updatedCollections.repliesByParentId,
        commentId,
        (comment) => ({
          ...comment,
          reaction: previousReaction,
        }),
      );

      setRootComments(rollbackCollections.rootComments);
      setRepliesByParentId(rollbackCollections.repliesByParentId);
      Alert.alert(
        "Khong the cap nhat cam xuc",
        error instanceof Error ? error.message : "Vui long thu lai.",
      );
    }
  }, []);

  const handleCommentReactionSelect = useCallback(
    async (commentId: number, nextReaction: ArticleReaction) => {
      const targetComment = findCommentById(
        rootCommentsRef.current,
        repliesByParentIdRef.current,
        commentId,
      );

      if (!targetComment || targetComment.reaction === nextReaction) {
        return;
      }

      const previousReaction = targetComment.reaction;
      const updatedCollections = updateCommentInCollections(
        rootCommentsRef.current,
        repliesByParentIdRef.current,
        commentId,
        (comment) => ({
          ...comment,
          reaction: nextReaction,
        }),
      );

      setRootComments(updatedCollections.rootComments);
      setRepliesByParentId(updatedCollections.repliesByParentId);

      try {
        if (previousReaction === null) {
          await createCommentReaction(commentId, nextReaction);
        } else {
          await updateCommentReaction(commentId, nextReaction);
        }
      } catch (error) {
        const rollbackCollections = updateCommentInCollections(
          updatedCollections.rootComments,
          updatedCollections.repliesByParentId,
          commentId,
          (comment) => ({
            ...comment,
            reaction: previousReaction,
          }),
        );

        setRootComments(rollbackCollections.rootComments);
        setRepliesByParentId(rollbackCollections.repliesByParentId);
        Alert.alert(
          "Khong the cap nhat cam xuc",
          error instanceof Error ? error.message : "Vui long thu lai.",
        );
      }
    },
    [],
  );

  const findComment = useCallback((commentId: number) => {
    return findCommentById(
      rootCommentsRef.current,
      repliesByParentIdRef.current,
      commentId,
    );
  }, []);

  const insertComment = useCallback(
    (createdComment: CommentItem) => {
      const mappedComment = mapCommentItem(createdComment);

      if (mappedComment.parentCommentId !== null) {
        setRepliesByParentId((currentValue) => ({
          ...currentValue,
          [mappedComment.parentCommentId as number]: dedupeComments([
            mappedComment,
            ...(currentValue[mappedComment.parentCommentId as number] ?? []),
          ]),
        }));
        setExpandedReplyIds((currentValue) => {
          const nextValue = new Set(currentValue);
          nextValue.add(mappedComment.parentCommentId as number);
          return nextValue;
        });
        const updatedCollections = updateCommentInCollections(
          rootCommentsRef.current,
          repliesByParentIdRef.current,
          mappedComment.parentCommentId,
          (comment) => ({
            ...comment,
            hasChildComment: true,
          }),
        );

        setRootComments(updatedCollections.rootComments);
      } else {
        setRootComments((currentValue) => [mappedComment, ...currentValue]);
      }

      onCommentCountChange?.(1);
      return mappedComment;
    },
    [onCommentCountChange],
  );

  const upsertComment = useCallback((nextComment: CommentItem) => {
    const mappedComment = mapCommentItem(nextComment);

    if (mappedComment.parentCommentId !== null) {
      setRepliesByParentId((currentValue) => ({
        ...currentValue,
        [mappedComment.parentCommentId as number]: dedupeComments([
          mappedComment,
          ...(currentValue[mappedComment.parentCommentId as number] ?? []),
        ]),
      }));
      setExpandedReplyIds((currentValue) => {
        const nextValue = new Set(currentValue);
        nextValue.add(mappedComment.parentCommentId as number);
        return nextValue;
      });

      const updatedCollections = updateCommentInCollections(
        rootCommentsRef.current,
        repliesByParentIdRef.current,
        mappedComment.parentCommentId,
        (comment) => ({
          ...comment,
          hasChildComment: true,
        }),
      );

      setRootComments(updatedCollections.rootComments);
      return mappedComment;
    }

    setRootComments((currentValue) =>
      dedupeComments([mappedComment, ...currentValue]),
    );
    return mappedComment;
  }, []);

  const replaceComment = useCallback((updatedComment: CommentItem) => {
    const mappedComment = mapCommentItem(updatedComment);
    const updatedCollections = updateCommentInCollections(
      rootCommentsRef.current,
      repliesByParentIdRef.current,
      mappedComment.id,
      () => ({
        ...mappedComment,
        hasChildComment:
          (repliesByParentIdRef.current[mappedComment.id]?.length ?? 0) > 0 ||
          mappedComment.hasChildComment,
      }),
    );

    setRootComments(updatedCollections.rootComments);
    setRepliesByParentId(updatedCollections.repliesByParentId);
    return mappedComment;
  }, []);

  const removeComment = useCallback(
    (targetComment: CommentCardProps) => {
      const removalState = removeCommentFromCollections(
        rootCommentsRef.current,
        repliesByParentIdRef.current,
        replyCursorByParentIdRef.current,
        expandedReplyIdsRef.current,
        targetComment,
      );

      setRootComments(removalState.rootComments);
      setRepliesByParentId(removalState.repliesByParentId);
      setReplyCursorByParentId(removalState.replyCursorByParentId);
      setExpandedReplyIds(removalState.expandedReplyIds);
      onCommentCountChange?.(-removalState.removedCount);
      return removalState;
    },
    [onCommentCountChange],
  );

  const flatComments = useMemo(
    () =>
      flattenCommentThread({
        callbacks: {
          onMorePress: (commentId, anchor) => {
            const comment = findCommentById(
              rootComments,
              repliesByParentId,
              commentId,
            );

            if (!comment) {
              return;
            }

            onCommentMorePress?.(comment, anchor);
          },
          onReactionPickerVisibilityChange: (visible) =>
            setIsListScrollEnabled(!visible),
          onReactionPress: handleCommentReactionPress,
          onReactionSelect: handleCommentReactionSelect,
          onReplyPress: (commentId) => {
            const comment = findCommentById(
              rootComments,
              repliesByParentId,
              commentId,
            );

            if (!comment) {
              return;
            }

            onReplyPress?.(comment);
          },
          onToggleRepliesPress: handleToggleRepliesPress,
        },
        expandedReplyIds,
        loadingRepliesByParentId,
        repliesByParentId,
        replyCursorByParentId,
        rootComments,
      }),
    [
      expandedReplyIds,
      handleCommentReactionPress,
      handleCommentReactionSelect,
      handleToggleRepliesPress,
      loadingRepliesByParentId,
      onCommentMorePress,
      onReplyPress,
      repliesByParentId,
      replyCursorByParentId,
      rootComments,
    ],
  );

  return {
    applyInitialCommentPayload,
    currentProfile,
    findComment,
    flatComments,
    handleCommentReactionPress,
    handleCommentReactionSelect,
    isInitialLoading,
    isListScrollEnabled,
    isLoadingMore,
    isRefreshing,
    insertComment,
    loadMoreComments,
    refresh,
    removeComment,
    replaceComment,
    resetThread,
    rootComments,
    upsertComment,
  };
}
