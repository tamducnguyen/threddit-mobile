import type { ContentFeedItem } from "../api/content";
import type {
  ArticleCardProps,
  ArticleReaction,
  ArticleUser,
} from "../components";

export type ContentFeedEntry =
  | {
      article: ArticleCardProps;
      id: string;
      kind: "article";
    }
  | {
      article: Omit<ArticleCardProps, "style">;
      id: string;
      kind: "share";
      shareId: number;
      shareMessage?: string | null;
      sharedAt: string;
      sharer: ArticleUser;
    };

function normalizeCount(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function normalizeReaction(
  value: string | null | undefined,
): ArticleReaction | null {
  switch (value) {
    case "love":
    case "haha":
    case "wow":
    case "sad":
    case "angry":
    case "like":
      return value;
    default:
      return null;
  }
}

function getAvatarUrl(user: Record<string, unknown> | null | undefined) {
  return typeof user?.avatarUrl === "string" && user.avatarUrl.trim()
    ? user.avatarUrl.trim()
    : "";
}

export function normalizeUser(
  user: Record<string, unknown> | null | undefined,
  fallbackUsername: string,
  fallbackDisplayName: string,
): ArticleUser {
  const username =
    typeof user?.username === "string" && user.username.trim()
      ? user.username.trim()
      : fallbackUsername;
  const displayName =
    typeof user?.displayName === "string" && user.displayName.trim()
      ? user.displayName.trim()
      : username || fallbackDisplayName;

  return {
    avatarUrl: getAvatarUrl(user),
    displayName,
    username,
  };
}

function normalizeMediaFiles(mediaFiles: ContentFeedItem["mediaFiles"]) {
  if (!Array.isArray(mediaFiles)) {
    return [];
  }

  return mediaFiles
    .filter((item) => item && typeof item.url === "string" && item.url.trim())
    .map((item, index) => ({
      id: typeof item.id === "number" ? item.id : index + 1,
      sortOrder:
        typeof item.sortOrder === "number" ? item.sortOrder : index + 1,
      type:
        typeof item.type === "string" && item.type.trim()
          ? item.type.trim()
          : "image/jpeg",
      url: item.url.trim(),
    }));
}

export function isSharedFeedItem(item: ContentFeedItem) {
  const type = typeof item.type === "string" ? item.type.toLowerCase() : "";

  return (
    type.includes("share") ||
    Boolean(item.shareId || item.sharer || item.shareMessage || item.sharedAt)
  );
}

function getPinnedItemPriority(item: ContentFeedItem) {
  return !isSharedFeedItem(item) && Boolean(item.isPinned) ? 1 : 0;
}

function getPinnedEntryPriority(entry: ContentFeedEntry) {
  return entry.kind === "article" && Boolean(entry.article.isPinned) ? 1 : 0;
}

export function buildArticle(
  item: ContentFeedItem,
  fallbackId: number,
): Omit<ArticleCardProps, "style"> {
  const articleId = typeof item.id === "number" ? item.id : fallbackId;
  const createdAt = item.createdAt || item.updatedAt || new Date().toISOString();
  const updatedAt = item.updatedAt || item.createdAt || createdAt;

  return {
    author: normalizeUser(
      item.author as Record<string, unknown> | undefined,
      `user_${articleId}`,
      "Nguoi dung",
    ),
    commentNumber: normalizeCount(item.commentNumber),
    createdAt,
    id: articleId,
    isPinned: Boolean(item.isPinned),
    isOwner: Boolean(item.isOwner),
    isSaved: Boolean(item.isSaved),
    isShared: Boolean(item.isShared),
    mediaFiles: normalizeMediaFiles(item.mediaFiles),
    mentionedUsers: Array.isArray(item.mentionedUsers)
      ? item.mentionedUsers.map((user, index) =>
          normalizeUser(
            user as Record<string, unknown>,
            `mentioned_${articleId}_${index}`,
            `Nguoi dung ${index + 1}`,
          ),
        )
      : [],
    reaction: normalizeReaction(item.reaction),
    reactionNumber: normalizeCount(item.reactionNumber),
    saveNumber: normalizeCount(item.saveNumber),
    shareNumber: normalizeCount(item.shareNumber),
    text: typeof item.text === "string" ? item.text : null,
    updatedAt,
  };
}

export function mapFeedItems(items: ContentFeedItem[]): ContentFeedEntry[] {
  return [...items]
    .sort((left, right) => getPinnedItemPriority(right) - getPinnedItemPriority(left))
    .map((item, index) => {
      const article = buildArticle(item, index + 1);

      if (isSharedFeedItem(item)) {
        return {
          article,
          id: `share-${item.shareId ?? article.id}`,
          kind: "share" as const,
          shareId: typeof item.shareId === "number" ? item.shareId : article.id,
          shareMessage:
            typeof item.shareMessage === "string" ? item.shareMessage : null,
          sharedAt: item.sharedAt || article.updatedAt,
          sharer: normalizeUser(
            item.sharer as Record<string, unknown> | undefined,
            `sharer_${article.id}`,
            "Nguoi chia se",
          ),
        };
      }

      return {
        article,
        id: `article-${article.id}`,
        kind: "article" as const,
      };
    });
}

export function dedupeFeedEntries(entries: ContentFeedEntry[]) {
  const seenIds = new Set<string>();

  return entries.filter((entry) => {
    if (seenIds.has(entry.id)) {
      return false;
    }

    seenIds.add(entry.id);
    return true;
  });
}

export function findArticleInEntries(
  entries: ContentFeedEntry[],
  contentId: number,
) {
  for (const entry of entries) {
    if (entry.article.id === contentId) {
      return entry.article;
    }
  }

  return null;
}

export function updateArticleReactionState(
  entries: ContentFeedEntry[],
  contentId: number,
  nextReaction: ArticleReaction | null,
  countDelta: number,
) {
  return entries.map((entry) => {
    if (entry.article.id !== contentId) {
      return entry;
    }

    return {
      ...entry,
      article: {
        ...entry.article,
        reaction: nextReaction,
        reactionNumber: Math.max(entry.article.reactionNumber + countDelta, 0),
      },
    };
  });
}

export function updateArticleShareState(
  entries: ContentFeedEntry[],
  contentId: number,
  nextIsShared: boolean,
  countDelta: number,
) {
  return entries.map((entry) => {
    if (entry.article.id !== contentId) {
      return entry;
    }

    return {
      ...entry,
      article: {
        ...entry.article,
        isShared: nextIsShared,
        shareNumber: Math.max(entry.article.shareNumber + countDelta, 0),
      },
    };
  });
}

export function updateArticleSaveState(
  entries: ContentFeedEntry[],
  contentId: number,
  nextIsSaved: boolean,
  countDelta: number,
) {
  return entries.map((entry) => {
    if (entry.article.id !== contentId) {
      return entry;
    }

    return {
      ...entry,
      article: {
        ...entry.article,
        isSaved: nextIsSaved,
        saveNumber: Math.max(entry.article.saveNumber + countDelta, 0),
      },
    };
  });
}

export function updateArticlePinState(
  entries: ContentFeedEntry[],
  contentId: number,
  nextIsPinned: boolean,
) {
  const nextEntries = entries.map((entry) => {
    if (entry.article.id !== contentId) {
      return entry;
    }

    return {
      ...entry,
      article: {
        ...entry.article,
        isPinned: nextIsPinned,
      },
    };
  });

  return [...nextEntries].sort(
    (left, right) => getPinnedEntryPriority(right) - getPinnedEntryPriority(left),
  );
}

export function removeEntriesByUsername(
  entries: ContentFeedEntry[],
  username: string,
) {
  return entries.filter((entry) => {
    if (entry.article.author.username === username) {
      return false;
    }

    if (entry.kind === "share" && entry.sharer.username === username) {
      return false;
    }

    return true;
  });
}

export function removeEntriesForDeletedTarget(
  entries: ContentFeedEntry[],
  target: "article" | "share",
  contentId: number,
) {
  if (target === "article") {
    return entries.filter((entry) => entry.article.id !== contentId);
  }

  return entries.filter(
    (entry) => !(entry.kind === "share" && entry.shareId === contentId),
  );
}
