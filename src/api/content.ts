import type { ArticleReaction } from "../components";
import { requestAuthedJson, withQuery } from "./client";

export type ContentType = "post" | "story";

type ReactionMutationPayload = {
  type: ArticleReaction;
};

type ShareMutationPayload = {
  message?: string;
};

type CreateContentPayload = {
  mentionedUsers?: string[];
  text?: string;
  type: "post" | "story";
  uploadSessionId?: string;
};

type UpdateContentPayload = {
  mediaFiles?: {
    mediaKey: string;
    sortOrder: number;
  }[];
  mentionedUsers?: string[];
  text?: string;
  uploadSessionId?: string;
};

type SearchContentsOptions = {
  cursor?: string | null;
  key: string;
};

type User = {
  avatarUrl: string;
  displayName: string;
  username: string;
};

type MediaFile = {
  id: number;
  sortOrder: number;
  type: string;
  url: string;
};

export type ContentItem = {
  author: User;
  commentNumber: number;
  createdAt: string;
  id: number;
  isOwner: boolean;
  isPinned: boolean;
  isSaved: boolean;
  isShared: boolean;
  mediaFiles: MediaFile[];
  mentionedUsers: User[];
  reaction: ArticleReaction | null;
  reactionNumber: number;
  saveNumber: number;
  shareNumber: number;
  text: string | null;
  type: string;
  updatedAt: string;
};

export type ContentFeedItem = ContentItem & {
  shareId?: number | null;
  shareMessage?: string | null;
  sharedAt?: string | null;
  sharer?: User | null;
};

type SavedContentItem = ContentItem & {
  saveId: number;
  savedAt: string;
};

type GetFeedData = {
  feedItems: ContentFeedItem[];
};

type GetContentDetailData = {
  content: ContentItem;
};

type GetReelData = {
  reelItems: ContentFeedItem[];
};

type GetFriendStoriesData = {
  cursor: string | null;
  stories: ContentItem[];
};

type GetPinnedStoriesData = {
  cursor: string | null;
  pinnedStories: ContentItem[];
};

type GetTimelineContentsData = {
  cursor: string | null;
  pinnedContents?: ContentFeedItem[];
  timelineItems: ContentFeedItem[];
};

type GetSavedContentsData = {
  cursor: string | null;
  savedContents: SavedContentItem[];
};

type GetSearchedContentsData = {
  contents: ContentItem[];
  cursor?: string | null;
};

const NOT_AUTHENTICATED_MESSAGE = "Bạn cần đăng nhập để tải nội dung.";
const DEFAULT_ERROR_MESSAGE = "Yêu cầu thất bại. Vui lòng thử lại.";

function withCursor(path: string, cursor?: string | null) {
  return withQuery(path, { cursor });
}

async function getJson<TData>(
  path: string,
  defaultErrorMessage = DEFAULT_ERROR_MESSAGE,
) {
  return requestAuthedJson<TData>(path, {
    defaultErrorMessage,
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

async function mutate(
  path: string,
  method: "DELETE" | "PATCH" | "POST",
  body?:
    | CreateContentPayload
    | ReactionMutationPayload
    | ShareMutationPayload
    | UpdateContentPayload,
  defaultErrorMessage = DEFAULT_ERROR_MESSAGE,
) {
  await requestAuthedJson(path, {
    body,
    defaultErrorMessage,
    method,
    notAuthenticatedMessage: NOT_AUTHENTICATED_MESSAGE,
  });
}

export async function getFeedItems() {
  const body = await getJson<GetFeedData>("content/feed");
  return body?.data?.feedItems ?? [];
}

export async function getTimelineItems(cursor?: string | null) {
  const body = await getJson<GetTimelineContentsData>(
    withCursor("content/timeline-content", cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    pinnedContents: body?.data?.pinnedContents ?? [],
    timelineItems: body?.data?.timelineItems ?? [],
  };
}

export async function getOtherTimelineItems(
  username: string,
  cursor?: string | null,
) {
  const encodedUsername = encodeURIComponent(username.trim());
  const body = await getJson<GetTimelineContentsData>(
    withCursor(`content/${encodedUsername}/timeline-content`, cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    pinnedContents: body?.data?.pinnedContents ?? [],
    timelineItems: body?.data?.timelineItems ?? [],
  };
}

export async function getContentDetail(contentId: number) {
  const body = await getJson<GetContentDetailData>(`content/${contentId}`);
  return body?.data?.content as ContentItem;
}

export async function getSavedContent(cursor?: string | null) {
  const body = await getJson<GetSavedContentsData>(
    withCursor("content/saved-content", cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    items: body?.data?.savedContents ?? [],
  };
}

export async function getSearchedContents({
  cursor,
  key,
}: SearchContentsOptions) {
  const body = await getJson<GetSearchedContentsData>(
    withQuery("content", { cursor, key }),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    items: (body?.data?.contents ?? []) as ContentFeedItem[],
  };
}

export async function getReelItems() {
  const body = await getJson<GetReelData>("content/reel");
  return body?.data?.reelItems ?? [];
}

export async function getFriendStories(cursor?: string) {
  const body = await getJson<GetFriendStoriesData>(
    withCursor("content/friend-stories", cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    stories: body?.data?.stories ?? [],
  };
}

export async function getOtherCurrentStories(
  username: string,
  cursor?: string,
) {
  const encodedUsername = encodeURIComponent(username.trim());
  const body = await getJson<GetFriendStoriesData>(
    withCursor(`content/${encodedUsername}/current-stories`, cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    stories: body?.data?.stories ?? [],
  };
}

export async function getMyCurrentStories(cursor?: string | null) {
  const body = await getJson<GetFriendStoriesData>(
    withCursor("content/current-stories", cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    stories: body?.data?.stories ?? [],
  };
}

export async function getPinnedStories(cursor?: string | null) {
  const body = await getJson<GetPinnedStoriesData>(
    withCursor("content/pinned-stories", cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    stories: body?.data?.pinnedStories ?? [],
  };
}

export async function getOtherPinnedStories(
  username: string,
  cursor?: string | null,
) {
  const encodedUsername = encodeURIComponent(username.trim());
  const body = await getJson<GetPinnedStoriesData>(
    withCursor(`content/${encodedUsername}/pinned-stories`, cursor),
  );

  return {
    cursor: body?.data?.cursor ?? null,
    stories: body?.data?.pinnedStories ?? [],
  };
}

export function createContentReaction(
  contentId: number,
  type: ArticleReaction,
) {
  return mutate(`content/${contentId}/reaction`, "POST", { type });
}

export function updateContentReaction(
  contentId: number,
  type: ArticleReaction,
) {
  return mutate(`content/${contentId}/reaction`, "PATCH", { type });
}

export function deleteContentReaction(contentId: number) {
  return mutate(`content/${contentId}/reaction`, "DELETE");
}

export function shareContent(contentId: number, message: string) {
  const trimmedMessage = message.trim();

  return mutate(`content/${contentId}/share`, "POST", {
    message: trimmedMessage || undefined,
  });
}

export function unshareContent(contentId: number) {
  return mutate(`content/${contentId}/share`, "DELETE");
}

export function saveContent(contentId: number) {
  return mutate(`content/${contentId}/save`, "POST");
}

export function unsaveContent(contentId: number) {
  return mutate(`content/${contentId}/unsave`, "DELETE");
}

export function pinContent(contentId: number) {
  return mutate(`content/${contentId}/pin`, "POST");
}

export function unpinContent(contentId: number) {
  return mutate(`content/${contentId}/pin`, "DELETE");
}

export function updateContent(contentId: number, text: string) {
  return mutate(`content/${contentId}`, "PATCH", { text });
}

export function deleteContent(contentId: number) {
  return mutate(`content/${contentId}`, "DELETE");
}

export function createContent({
  mentionedUsers,
  text,
  type = "post",
  uploadSessionId,
}: {
  mentionedUsers?: string[];
  text?: string;
  type?: "post" | "story";
  uploadSessionId?: string;
}) {
  return mutate("content", "POST", {
    mentionedUsers,
    text,
    type,
    uploadSessionId,
  });
}

export function updateContentPayload(
  contentId: number,
  payload: UpdateContentPayload,
) {
  return mutate(`content/${contentId}`, "PATCH", payload);
}
