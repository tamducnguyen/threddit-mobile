import { useEffect, useRef, useState } from "react";
import { Alert, type ViewToken } from "react-native";
import { blockUser } from "../api/block";
import {
  createContentReaction,
  deleteContent,
  deleteContentReaction,
  pinContent,
  saveContent,
  unsaveContent,
  unpinContent,
  unshareContent,
  updateContentReaction,
  type ContentFeedItem,
} from "../api/content";
import { getCurrentProfile, type CurrentProfile } from "../api/profile";
import type {
  ArticleCardProps,
  ArticleReaction,
  MoreOptionAnchor,
} from "../components";
import { useSharePopup } from "./useSharePopup";
import {
  dedupeFeedEntries,
  findArticleInEntries,
  mapFeedItems,
  removeEntriesByUsername,
  removeEntriesForDeletedTarget,
  updateArticlePinState,
  updateArticleReactionState,
  updateArticleSaveState,
  updateArticleShareState,
  type ContentFeedEntry,
} from "../utils/content-feed";

type FeedLoadResult =
  | ContentFeedItem[]
  | {
      hasMore?: boolean;
      items: ContentFeedItem[];
    };

type ActiveMoreOption =
  | {
      articleId: number;
      anchor: MoreOptionAnchor;
      id: number;
      initialText: string;
      isPinned: boolean;
      isOwner: boolean;
      target: "article" | "share";
      username: string;
    }
  | null;

type ActiveShareTarget = {
  contentId: number;
} | null;

type UseContentFeedOptions = {
  loadInitial: () => Promise<FeedLoadResult>;
  loadMore?: () => Promise<FeedLoadResult>;
  reloadDeps?: readonly unknown[];
  onOpenEditContent: (payload: {
    article: Omit<ArticleCardProps, "style">;
    contentId: number;
    initialText?: string | null;
  }) => void;
  loadProfile?: () => Promise<CurrentProfile>;
};

function normalizeFeedResult(result: FeedLoadResult) {
  if (Array.isArray(result)) {
    return {
      hasMore: result.length > 0,
      items: result,
    };
  }

  return {
    hasMore: result.hasMore ?? result.items.length > 0,
    items: result.items,
  };
}

export function useContentFeed({
  loadInitial,
  loadMore,
  reloadDeps = [],
  onOpenEditContent,
  loadProfile = getCurrentProfile,
}: UseContentFeedOptions) {
  const [currentProfile, setCurrentProfile] = useState<CurrentProfile | null>(
    null,
  );
  const [feedEntries, setFeedEntries] = useState<ContentFeedEntry[]>([]);
  const [isFeedScrollEnabled, setIsFeedScrollEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [hasMoreFeed, setHasMoreFeed] = useState(true);
  const [visibleFeedEntryIds, setVisibleFeedEntryIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [activeMoreOption, setActiveMoreOption] =
    useState<ActiveMoreOption>(null);
  const isMountedRef = useRef(true);
  const isLoadingMoreRef = useRef(false);
  const loadInitialRef = useRef(loadInitial);
  const loadMoreRef = useRef(loadMore);
  const loadProfileRef = useRef(loadProfile);
  const onOpenEditContentRef = useRef(onOpenEditContent);
  const viewabilityConfigRef = useRef({
    itemVisiblePercentThreshold: 60,
  });

  loadInitialRef.current = loadInitial;
  loadMoreRef.current = loadMore;
  loadProfileRef.current = loadProfile;
  onOpenEditContentRef.current = onOpenEditContent;
  const onViewableItemsChangedRef = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: Array<ViewToken>;
    }) => {
      const nextVisibleEntryIds = new Set<string>();

      viewableItems.forEach((viewableItem) => {
        if (!viewableItem.isViewable) {
          return;
        }

        const entry = viewableItem.item as ContentFeedEntry | undefined;

        if (entry?.id) {
          nextVisibleEntryIds.add(entry.id);
        }
      });

      setVisibleFeedEntryIds((currentVisibleEntryIds) => {
        if (
          currentVisibleEntryIds.size === nextVisibleEntryIds.size &&
          [...nextVisibleEntryIds].every((entryId) =>
            currentVisibleEntryIds.has(entryId),
          )
        ) {
          return currentVisibleEntryIds;
        }

        return nextVisibleEntryIds;
      });
    },
  );

  const {
    activeShareTarget,
    closeSharePopup,
    isShareSubmitting,
    openSharePopup,
    setShareMessage,
    shareMessage,
    submitShare,
  } = useSharePopup<Exclude<ActiveShareTarget, null>>({
    onError: (error) => {
      Alert.alert(
        "Không thể chia sẻ bài viết",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    },
    onSuccess: (target) => {
      setFeedEntries((currentEntries) =>
        updateArticleShareState(currentEntries, target.contentId, true, 1),
      );
    },
  });

  useEffect(() => {
    isMountedRef.current = true;

    const loadContentFeed = async () => {
      const [feedResult, profileResult] = await Promise.allSettled([
        loadInitialRef.current(),
        loadProfileRef.current(),
      ]);

      if (!isMountedRef.current) {
        return;
      }

      if (feedResult.status === "fulfilled") {
        const normalizedResult = normalizeFeedResult(feedResult.value);
        setFeedEntries(dedupeFeedEntries(mapFeedItems(normalizedResult.items)));
        setHasMoreFeed(normalizedResult.hasMore);
        setLoadError(null);
        setLoadMoreError(null);
      } else {
        setFeedEntries([]);
        setHasMoreFeed(false);
        setLoadError(
          feedResult.reason instanceof Error
            ? feedResult.reason.message
            : "Không thể tải feed.",
        );
      }

      if (profileResult.status === "fulfilled") {
        setCurrentProfile(profileResult.value);
      } else {
        setCurrentProfile(null);
      }

      setIsLoading(false);
    };

    void loadContentFeed();

    return () => {
      isMountedRef.current = false;
    };
  }, reloadDeps);

  const closeMoreOptions = () => {
    setActiveMoreOption(null);
  };

  const openMoreOptions = (
    id: number,
    isOwner: boolean,
    target: "article" | "share",
    anchor: MoreOptionAnchor,
    username: string,
    initialText: string | null | undefined,
    isPinned: boolean,
    articleId: number,
  ) => {
    setActiveMoreOption({
      anchor,
      articleId,
      id,
      initialText: typeof initialText === "string" ? initialText : "",
      isPinned,
      isOwner,
      target,
      username,
    });
  };

  const handleMoreOptionReport = () => {
    closeMoreOptions();
    Alert.alert("Báo cáo", "Backend hiện chưa có endpoint báo cáo cho bài viết.");
  };

  const handleMoreOptionBlock = async () => {
    if (!activeMoreOption) {
      return null;
    }

    const { username } = activeMoreOption;
    closeMoreOptions();

    try {
      await blockUser(username);
      setFeedEntries((currentEntries) =>
        removeEntriesByUsername(currentEntries, username),
      );
      return username;
    } catch (error) {
      Alert.alert(
        "Không thể chặn người dùng",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }

    return null;
  };

  const handleMoreOptionDelete = async () => {
    if (!activeMoreOption) {
      return;
    }

    const { articleId, id, target } = activeMoreOption;
    closeMoreOptions();

    try {
      await deleteContent(id);

      setFeedEntries((currentEntries) => {
        const nextEntries = removeEntriesForDeletedTarget(
          currentEntries,
          target,
          id,
        );

        if (target === "share") {
          return updateArticleShareState(nextEntries, articleId, false, -1);
        }

        return nextEntries;
      });
    } catch (error) {
      Alert.alert(
        target === "share" ? "Không thể xóa bài chia sẻ" : "Không thể xóa bài viết",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const handleMoreOptionEdit = () => {
    if (!activeMoreOption) {
      return;
    }

    const article = findArticleInEntries(feedEntries, activeMoreOption.articleId);

    if (!article) {
      closeMoreOptions();
      return;
    }

    onOpenEditContentRef.current({
      article,
      contentId: activeMoreOption.id,
      initialText: activeMoreOption.initialText,
    });
    closeMoreOptions();
  };

  const handleMoreOptionPin = async () => {
    if (!activeMoreOption || activeMoreOption.target !== "article") {
      return;
    }

    const { articleId, isPinned } = activeMoreOption;
    closeMoreOptions();

    setFeedEntries((currentEntries) =>
      updateArticlePinState(currentEntries, articleId, !isPinned),
    );

    try {
      if (isPinned) {
        await unpinContent(articleId);
      } else {
        await pinContent(articleId);
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setFeedEntries((currentEntries) =>
        updateArticlePinState(currentEntries, articleId, isPinned),
      );
      Alert.alert(
        isPinned ? "Không thể hủy ghim bài viết" : "Không thể ghim bài viết",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const handleReactionTap = async (contentId: number) => {
    const currentArticle = findArticleInEntries(feedEntries, contentId);

    if (!currentArticle) {
      return;
    }

    const previousReaction = currentArticle.reaction;
    const nextReaction: ArticleReaction | null =
      previousReaction === null ? "like" : null;
    const countDelta = previousReaction === null ? 1 : -1;

    setFeedEntries((currentEntries) =>
      updateArticleReactionState(
        currentEntries,
        contentId,
        nextReaction,
        countDelta,
      ),
    );

    try {
      if (previousReaction === null) {
        await createContentReaction(contentId, "like");
      } else {
        await deleteContentReaction(contentId);
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setFeedEntries((currentEntries) =>
        updateArticleReactionState(
          currentEntries,
          contentId,
          previousReaction,
          -countDelta,
        ),
      );
      Alert.alert(
        "Không thể cập nhật cảm xúc",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const handleReactionSelect = async (
    contentId: number,
    nextReaction: ArticleReaction,
  ) => {
    const currentArticle = findArticleInEntries(feedEntries, contentId);

    if (!currentArticle || currentArticle.reaction === nextReaction) {
      return;
    }

    const previousReaction = currentArticle.reaction;
    const countDelta = previousReaction === null ? 1 : 0;

    setFeedEntries((currentEntries) =>
      updateArticleReactionState(
        currentEntries,
        contentId,
        nextReaction,
        countDelta,
      ),
    );

    try {
      if (previousReaction === null) {
        await createContentReaction(contentId, nextReaction);
      } else {
        await updateContentReaction(contentId, nextReaction);
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setFeedEntries((currentEntries) =>
        updateArticleReactionState(
          currentEntries,
          contentId,
          previousReaction,
          -countDelta,
        ),
      );
      Alert.alert(
        "Không thể cập nhật cảm xúc",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const handleSharePress = async (contentId: number) => {
    const currentArticle = findArticleInEntries(feedEntries, contentId);

    if (!currentArticle) {
      return;
    }

    if (currentArticle.isShared) {
      try {
        await unshareContent(contentId);
        setFeedEntries((currentEntries) =>
          updateArticleShareState(currentEntries, contentId, false, -1),
        );
      } catch (error) {
        Alert.alert(
          "Không thể hủy chia sẻ",
          error instanceof Error ? error.message : "Vui lòng thử lại.",
        );
      }
      return;
    }

    openSharePopup({ contentId });
  };

  const handleSavePress = async (contentId: number) => {
    const currentArticle = findArticleInEntries(feedEntries, contentId);

    if (!currentArticle) {
      return;
    }

    const previousIsSaved = currentArticle.isSaved;
    const nextIsSaved = !previousIsSaved;
    const countDelta = nextIsSaved ? 1 : -1;

    setFeedEntries((currentEntries) =>
      updateArticleSaveState(
        currentEntries,
        contentId,
        nextIsSaved,
        countDelta,
      ),
    );

    try {
      if (previousIsSaved) {
        await unsaveContent(contentId);
      } else {
        await saveContent(contentId);
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setFeedEntries((currentEntries) =>
        updateArticleSaveState(
          currentEntries,
          contentId,
          previousIsSaved,
          -countDelta,
        ),
      );
      Alert.alert(
        previousIsSaved ? "Không thể bỏ lưu bài viết" : "Không thể lưu bài viết",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const loadMoreFeed = async () => {
    if (
      isLoading ||
      isLoadingMoreRef.current ||
      !hasMoreFeed ||
      !loadMoreRef.current
    ) {
      return;
    }

    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    setLoadMoreError(null);

    try {
      const nextItemsResult = normalizeFeedResult(await loadMoreRef.current());

      if (!isMountedRef.current) {
        return;
      }

      setFeedEntries((currentEntries) => [
        ...dedupeFeedEntries([
          ...currentEntries,
          ...mapFeedItems(nextItemsResult.items),
        ]),
      ]);
      setHasMoreFeed(nextItemsResult.hasMore);
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      setLoadMoreError(
        error instanceof Error ? error.message : "Không thể tải thêm feed.",
      );
    } finally {
      isLoadingMoreRef.current = false;

      if (isMountedRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

  return {
    activeMoreOption,
    activeShareTarget,
    closeMoreOptions,
    closeSharePopup,
    currentProfile,
    feedEntries,
    handleMoreOptionBlock,
    handleMoreOptionDelete,
    handleMoreOptionEdit,
    handleMoreOptionPin,
    handleMoreOptionReport,
    handleReactionSelect,
    handleReactionTap,
    handleSavePress,
    handleSharePress,
    isFeedScrollEnabled,
    isLoading,
    isLoadingMore,
    isShareSubmitting,
    loadError,
    loadMoreError,
    loadMoreFeed,
    onViewableItemsChangedRef,
    openMoreOptions,
    openSharePopup,
    setFeedScrollEnabled: setIsFeedScrollEnabled,
    setShareMessage,
    shareMessage,
    submitShare,
    viewabilityConfigRef,
    visibleFeedEntryIds,
  };
}
