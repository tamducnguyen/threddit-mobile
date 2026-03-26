import type { CommentItem } from "../api/comment";
import type { ArticleReaction } from "../components/ArticleCard";
import type { CommentCardProps } from "../components/CommentCard";
import type { MoreOptionAnchor } from "../components/MoreOptionButton";

export type CommentThreadCallbacks = {
  onMorePress?: (id: number, anchor: MoreOptionAnchor) => void;
  onReactionPickerVisibilityChange?: (visible: boolean) => void;
  onReactionPress?: (id: number) => void;
  onReactionSelect?: (id: number, reaction: ArticleReaction) => void;
  onReplyPress?: (id: number) => void;
  onToggleRepliesPress?: (id: number) => void;
};

export function mapCommentItem(item: CommentItem): CommentCardProps {
  return {
    commenter: {
      avatarUrl:
        typeof item.commenter?.avatarUrl === "string"
          ? item.commenter.avatarUrl
          : "",
      displayName:
        typeof item.commenter?.displayName === "string" &&
        item.commenter.displayName.trim()
          ? item.commenter.displayName.trim()
          : typeof item.commenter?.username === "string"
            ? item.commenter.username.trim()
            : "Nguoi dung",
      username:
        typeof item.commenter?.username === "string" &&
        item.commenter.username.trim()
          ? item.commenter.username.trim()
          : `commenter_${item.id}`,
    },
    createdAt: item.createdAt,
    hasChildComment: Boolean(item.hasChildComment),
    id: item.id,
    isCommenter: Boolean(item.isCommenter),
    mediaFiles: Array.isArray(item.mediaFiles)
      ? item.mediaFiles
          .filter((mediaFile) => mediaFile && typeof mediaFile.url === "string")
          .map((mediaFile, index) => ({
            id: typeof mediaFile.id === "number" ? mediaFile.id : index + 1,
            sortOrder:
              typeof mediaFile.sortOrder === "number"
                ? mediaFile.sortOrder
                : index + 1,
            type:
              mediaFile.type === "audio" ||
              mediaFile.type === "video" ||
              mediaFile.type === "image"
                ? mediaFile.type
                : "image",
            url: mediaFile.url.trim(),
          }))
      : [],
    mentionedUsers: Array.isArray(item.mentionedUsers)
      ? item.mentionedUsers
          .map((user) => ({
            avatarUrl:
              typeof user?.avatarUrl === "string" ? user.avatarUrl.trim() : "",
            displayName:
              typeof user?.displayName === "string" && user.displayName.trim()
                ? user.displayName.trim()
                : typeof user?.username === "string"
                  ? user.username.trim()
                  : "Người dùng",
            username:
              typeof user?.username === "string" && user.username.trim()
                ? user.username.trim()
                : "",
          }))
          .filter((user) => user.username.length > 0)
      : [],
    parentCommentId:
      typeof item.parentCommentId === "number" ? item.parentCommentId : null,
    reaction: item.reaction,
    text: typeof item.text === "string" ? item.text : null,
    updatedAt: item.updatedAt || item.createdAt,
  };
}

export function dedupeComments(comments: CommentCardProps[]) {
  const seenIds = new Set<number>();

  return comments.filter((comment) => {
    if (seenIds.has(comment.id)) {
      return false;
    }

    seenIds.add(comment.id);
    return true;
  });
}

export function findCommentById(
  rootComments: CommentCardProps[],
  repliesByParentId: Record<number, CommentCardProps[]>,
  commentId: number,
) {
  for (const comment of rootComments) {
    if (comment.id === commentId) {
      return comment;
    }
  }

  for (const replyList of Object.values(repliesByParentId)) {
    const matchedComment =
      replyList.find((comment) => comment.id === commentId) ?? null;

    if (matchedComment) {
      return matchedComment;
    }
  }

  return null;
}

export function updateCommentInCollections(
  rootComments: CommentCardProps[],
  repliesByParentId: Record<number, CommentCardProps[]>,
  commentId: number,
  updater: (comment: CommentCardProps) => CommentCardProps,
) {
  const nextRootComments = rootComments.map((comment) =>
    comment.id === commentId ? updater(comment) : comment,
  );
  const nextRepliesByParentId = Object.fromEntries(
    Object.entries(repliesByParentId).map(([parentId, replies]) => [
      parentId,
      replies.map((comment) =>
        comment.id === commentId ? updater(comment) : comment,
      ),
    ]),
  ) as Record<number, CommentCardProps[]>;

  return {
    repliesByParentId: nextRepliesByParentId,
    rootComments: nextRootComments,
  };
}

function collectCommentTreeIds(
  commentId: number,
  repliesByParentId: Record<number, CommentCardProps[]>,
): number[] {
  const directReplies = repliesByParentId[commentId] ?? [];
  const descendantIds = directReplies.flatMap((reply) =>
    collectCommentTreeIds(reply.id, repliesByParentId),
  );

  return [commentId, ...descendantIds];
}

export function removeCommentFromCollections(
  rootComments: CommentCardProps[],
  repliesByParentId: Record<number, CommentCardProps[]>,
  replyCursorByParentId: Record<number, string | null>,
  expandedReplyIds: Set<number>,
  targetComment: CommentCardProps,
) {
  const removedIds = new Set(
    collectCommentTreeIds(targetComment.id, repliesByParentId),
  );
  const nextRootComments = rootComments.filter(
    (comment) => !removedIds.has(comment.id),
  );
  const nextRepliesByParentId = Object.fromEntries(
    Object.entries(repliesByParentId)
      .filter(([parentId]) => !removedIds.has(Number(parentId)))
      .map(([parentId, replies]) => [
        parentId,
        replies.filter((comment) => !removedIds.has(comment.id)),
      ])
      .filter(([, replies]) => replies.length > 0),
  ) as Record<number, CommentCardProps[]>;
  const nextReplyCursorByParentId = Object.fromEntries(
    Object.entries(replyCursorByParentId).filter(
      ([parentId]) => !removedIds.has(Number(parentId)),
    ),
  ) as Record<number, string | null>;
  const nextExpandedReplyIds = new Set(
    [...expandedReplyIds].filter((commentId) => !removedIds.has(commentId)),
  );

  if (
    targetComment.parentCommentId !== null &&
    !nextReplyCursorByParentId[targetComment.parentCommentId] &&
    !(nextRepliesByParentId[targetComment.parentCommentId]?.length ?? 0)
  ) {
    const updatedCollections = updateCommentInCollections(
      nextRootComments,
      nextRepliesByParentId,
      targetComment.parentCommentId,
      (comment) => ({
        ...comment,
        hasChildComment: false,
      }),
    );

    return {
      expandedReplyIds: nextExpandedReplyIds,
      removedCount: removedIds.size,
      repliesByParentId: updatedCollections.repliesByParentId,
      replyCursorByParentId: nextReplyCursorByParentId,
      rootComments: updatedCollections.rootComments,
    };
  }

  return {
    expandedReplyIds: nextExpandedReplyIds,
    removedCount: removedIds.size,
    repliesByParentId: nextRepliesByParentId,
    replyCursorByParentId: nextReplyCursorByParentId,
    rootComments: nextRootComments,
  };
}

export function flattenCommentThread({
  callbacks,
  expandedReplyIds,
  loadingRepliesByParentId,
  repliesByParentId,
  replyCursorByParentId,
  rootComments,
}: {
  callbacks?: CommentThreadCallbacks;
  expandedReplyIds: Set<number>;
  loadingRepliesByParentId: Record<number, boolean>;
  repliesByParentId: Record<number, CommentCardProps[]>;
  replyCursorByParentId: Record<number, string | null>;
  rootComments: CommentCardProps[];
}) {
  const items: CommentCardProps[] = [];

  const appendComments = (comments: CommentCardProps[], depth: number) => {
    comments.forEach((comment) => {
      const isExpanded = expandedReplyIds.has(comment.id);
      const replies = isExpanded ? (repliesByParentId[comment.id] ?? []) : [];

      items.push({
        ...comment,
        depth,
        hasMoreReplies: Boolean(replyCursorByParentId[comment.id]),
        isLoadingReplies: Boolean(loadingRepliesByParentId[comment.id]),
        isRepliesExpanded: isExpanded,
        onMorePress: callbacks?.onMorePress,
        onReactionPickerVisibilityChange:
          callbacks?.onReactionPickerVisibilityChange,
        onReactionPress: callbacks?.onReactionPress,
        onReactionSelect: callbacks?.onReactionSelect,
        onReplyPress: callbacks?.onReplyPress,
        onToggleRepliesPress: callbacks?.onToggleRepliesPress,
      });

      if (replies.length > 0) {
        appendComments(replies, depth + 1);
      }
    });
  };

  appendComments(rootComments, 0);
  return items;
}
