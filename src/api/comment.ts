import { ApiError, type ApiResponseBody } from "./auth";
import type { ArticleReaction } from "../components";
import { requestAuthedJson } from "./client";

type CommentUser = {
  avatarUrl: string;
  displayName: string;
  username: string;
};

type CommentMediaFile = {
  id: number;
  sortOrder: number;
  type: "audio" | "image" | "video";
  url: string;
};

export type CommentItem = {
  commenter: CommentUser;
  createdAt: string;
  hasChildComment: boolean;
  id: number;
  isCommenter: boolean;
  mediaFiles: CommentMediaFile[];
  mentionedUsers: CommentUser[];
  parentComment: CommentItem | null;
  parentCommentId: number | null;
  reaction:
    | "angry"
    | "haha"
    | "like"
    | "love"
    | "sad"
    | "wow"
    | null;
  text: string | null;
  updatedAt: string;
};

type GetCommentsData = {
  comments: CommentItem[];
  cursor: string | null;
};

type GetCommentDetailData = {
  comment: CommentItem;
};

type CreateCommentData = {
  createdComment: CommentItem;
};

type UpdateCommentData = {
  updatedComment: CommentItem;
};

type CreateCommentPayload = {
  mentionedUsers?: string[];
  parentCommentId?: number;
  text?: string;
  uploadSessionId?: string;
};

type UpdateCommentPayload = {
  mentionedUsers?: string[];
  removeMedia?: boolean;
  text?: string;
  uploadSessionId?: string;
};

const NOT_AUTHENTICATED_MESSAGE = "Bạn cần đăng nhập để tải bình luận.";
const DEFAULT_ERROR_MESSAGE = "Không thể tải bình luận. Vui lòng thử lại.";

function normalizeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeCommentUser(value: unknown) {
  const user =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  const username = normalizeString(user.username);

  return {
    avatarUrl: normalizeString(user.avatarUrl),
    displayName: normalizeString(user.displayName) || username || "Người dùng",
    username: username || "nguoi_dung",
  };
}

function normalizeCommentMediaType(value: unknown): CommentMediaFile["type"] {
  if (typeof value === "string") {
    const normalizedType = value.trim().toLowerCase();

    if (normalizedType.startsWith("video")) {
      return "video";
    }

    if (normalizedType.startsWith("audio")) {
      return "audio";
    }

    if (normalizedType === "video" || normalizedType === "audio") {
      return normalizedType;
    }
  }

  return "image";
}

function normalizeCommentMediaFiles(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item, index) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const mediaFile = item as Record<string, unknown>;
      const url = normalizeString(mediaFile.url);

      if (!url) {
        return null;
      }

      return {
        id:
          typeof mediaFile.id === "number" && Number.isFinite(mediaFile.id)
            ? mediaFile.id
            : index + 1,
        sortOrder:
          typeof mediaFile.sortOrder === "number" &&
          Number.isFinite(mediaFile.sortOrder)
            ? mediaFile.sortOrder
            : index + 1,
        type: normalizeCommentMediaType(mediaFile.type),
        url,
      } satisfies CommentMediaFile;
    })
    .filter((item): item is CommentMediaFile => item !== null);
}

function normalizeCommentReaction(value: unknown): CommentItem["reaction"] {
  switch (value) {
    case "angry":
    case "haha":
    case "like":
    case "love":
    case "sad":
    case "wow":
      return value;
    default:
      return null;
  }
}

function normalizeCommentItem(
  value: unknown,
  includeParentComment = true,
): CommentItem | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const comment = value as Record<string, unknown>;

  if (typeof comment.id !== "number" || !Number.isFinite(comment.id)) {
    return null;
  }

  const parentComment =
    includeParentComment && comment.parentComment
      ? normalizeCommentItem(comment.parentComment, false)
      : null;
  const parentCommentId =
    typeof comment.parentCommentId === "number" &&
    Number.isFinite(comment.parentCommentId)
      ? comment.parentCommentId
      : parentComment?.id ?? null;

  return {
    commenter: normalizeCommentUser(comment.commenter),
    createdAt: normalizeString(comment.createdAt) || new Date().toISOString(),
    hasChildComment: Boolean(comment.hasChildComment),
    id: comment.id,
    isCommenter: Boolean(comment.isCommenter),
    mediaFiles: normalizeCommentMediaFiles(comment.mediaFiles),
    mentionedUsers: Array.isArray(comment.mentionedUsers)
      ? comment.mentionedUsers.map(normalizeCommentUser)
      : [],
    parentComment,
    parentCommentId,
    reaction: normalizeCommentReaction(comment.reaction),
    text: typeof comment.text === "string" ? comment.text : null,
    updatedAt:
      normalizeString(comment.updatedAt) ||
      normalizeString(comment.createdAt) ||
      new Date().toISOString(),
  };
}

function normalizeCommentItems(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => normalizeCommentItem(item))
    .filter((item): item is CommentItem => item !== null);
}

export async function getComments(contentId: number, cursor?: string) {
  const path = cursor
    ? `content/${contentId}/comment?cursor=${encodeURIComponent(cursor)}`
    : `content/${contentId}/comment`;
  const body = await requestAuthedJson<GetCommentsData>(path, {
    defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });

  return {
    comments: normalizeCommentItems(body?.data?.comments),
    cursor:
      typeof body?.data?.cursor === "string" && body.data.cursor.trim()
        ? body.data.cursor.trim()
        : null,
  };
}

export async function createComment(
  contentId: number,
  payload: CreateCommentPayload,
) {
  const body = await requestAuthedJson<CreateCommentData>(
    `content/${contentId}/comment`,
    {
      body: payload,
      defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
      method: "POST",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return (
    normalizeCommentItem(body?.data?.createdComment) ?? {
      commenter: normalizeCommentUser(null),
      createdAt: new Date().toISOString(),
      hasChildComment: false,
      id: 0,
      isCommenter: false,
      mediaFiles: [],
      mentionedUsers: [],
      parentComment: null,
      parentCommentId: null,
      reaction: null,
      text: payload.text ?? null,
      updatedAt: new Date().toISOString(),
    }
  );
}

export async function getCommentReplies(commentId: number, cursor?: string) {
  const path = cursor
    ? `content/comment/${commentId}/replies?cursor=${encodeURIComponent(cursor)}`
    : `content/comment/${commentId}/replies`;
  const body = await requestAuthedJson<GetCommentsData>(path, {
    defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });

  return {
    comments: normalizeCommentItems(body?.data?.comments),
    cursor:
      typeof body?.data?.cursor === "string" && body.data.cursor.trim()
        ? body.data.cursor.trim()
        : null,
  };
}

export async function getCommentDetail(commentId: number) {
  const body = await requestAuthedJson<GetCommentDetailData>(
    `content/comment/${commentId}`,
    {
      defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );
  const normalizedComment = normalizeCommentItem(body?.data?.comment);

  if (!normalizedComment) {
    throw new ApiError("Không thể tải chi tiết bình luận.");
  }

  return normalizedComment;
}

export async function updateComment(
  commentId: number,
  payload: UpdateCommentPayload,
) {
  const body = await requestAuthedJson<UpdateCommentData>(
    `content/comment/${commentId}`,
    {
      body: payload,
      defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
      method: "PATCH",
      notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
    },
  );

  return (
    normalizeCommentItem(body?.data?.updatedComment) ?? {
      commenter: normalizeCommentUser(null),
      createdAt: new Date().toISOString(),
      hasChildComment: false,
      id: commentId,
      isCommenter: false,
      mediaFiles: [],
      mentionedUsers: [],
      parentComment: null,
      parentCommentId: null,
      reaction: null,
      text: payload.text ?? null,
      updatedAt: new Date().toISOString(),
    }
  );
}

export async function deleteComment(commentId: number) {
  await requestAuthedJson(`content/comment/${commentId}`, {
    defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
    method: "DELETE",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export async function createCommentReaction(
  commentId: number,
  type: ArticleReaction,
) {
  await requestAuthedJson(`content/comment/${commentId}/reaction`, {
    body: { type },
    defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
    method: "POST",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export async function updateCommentReaction(
  commentId: number,
  type: ArticleReaction,
) {
  await requestAuthedJson(`content/comment/${commentId}/reaction`, {
    body: { type },
    defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
    method: "PATCH",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export async function deleteCommentReaction(commentId: number) {
  await requestAuthedJson(`content/comment/${commentId}/reaction`, {
    defaultErrorMessage: DEFAULT_ERROR_MESSAGE,
    method: "DELETE",
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}
