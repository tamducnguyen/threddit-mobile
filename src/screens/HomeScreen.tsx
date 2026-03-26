import { startTransition, useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  getFeedItems,
  getFriendStories,
  type ContentFeedItem,
} from "../api/content";
import {
  getCurrentProfile,
  getProfileByUsername,
  type SearchProfile,
} from "../api/profile";
import { getErrorMessage } from "../api/auth";
import {
  AppLogo,
  BottomNav,
  ContentFeedList,
  MoreOptionPopover,
  SharePopup,
  StoriesRail,
  type ArticleCardProps,
  type StoryRailItem,
} from "../components";
import { useContentFeed } from "../hooks/useContentFeed";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";
import { buildArticle, isSharedFeedItem, normalizeUser } from "../utils/content-feed";

type HomeScreenProps = {
  onOpenCreateContent: () => void;
  onOpenCreateStory: () => void;
  onOpenDetailPost: (article: Omit<ArticleCardProps, "style">) => void;
  onOpenEditContent: (payload: {
    article: Omit<ArticleCardProps, "style">;
    contentId: number;
    initialText?: string | null;
  }) => void;
  onOpenMediaViewer: (payload: {
    author: ArticleCardProps["author"];
    createdAt: string;
    initialIndex: number;
    mediaFiles: ArticleCardProps["mediaFiles"];
    updatedAt: string;
  }) => void;
  onOpenReel: () => void;
  onOpenStory: (stories: StoryRailItem[], initialUserIndex: number) => void;
  onOpenNotification: () => void;
  onOpenProfile: () => void;
  onOpenViewedProfile: (profile: SearchProfile) => void;
  onOpenSearch: () => void;
  unreadNotificationCount?: number;
};

function mapStoryItems(items: ContentFeedItem[]): StoryRailItem[] {
  return items.reduce<StoryRailItem[]>((stories, item, index) => {
    const article = buildArticle(item, index + 1);
    const storyText =
      typeof article.text === "string" ? article.text.trim() : "";

    if (article.mediaFiles.length === 0 && !storyText) {
      return stories;
    }

    stories.push({
      active: true,
      id: item.shareId ?? article.id,
      isOwner: article.isOwner,
      mediaFiles: article.mediaFiles,
      createdAt: item.sharedAt || article.updatedAt,
      reaction: article.reaction,
      text: storyText || null,
      user: isSharedFeedItem(item)
        ? normalizeUser(
            item.sharer as Record<string, unknown> | undefined,
            `story_${article.id}`,
            "Story",
          )
        : article.author,
    });

    return stories;
  }, []);
}

function removeStoriesByUsername(stories: StoryRailItem[], username: string) {
  return stories.filter((story) => story.user.username !== username);
}

function dedupeStoriesByUser(stories: StoryRailItem[]) {
  const seen = new Set<string>();

  return stories.reduce<StoryRailItem[]>((acc, story) => {
    const username = story.user.username;

    if (seen.has(username)) {
      return acc;
    }

    seen.add(username);
    acc.push(story);
    return acc;
  }, []);
}

export function HomeScreen({
  onOpenCreateContent,
  onOpenCreateStory,
  onOpenDetailPost,
  onOpenEditContent,
  onOpenMediaViewer,
  onOpenNotification,
  onOpenReel,
  onOpenStory,
  onOpenProfile,
  onOpenViewedProfile,
  onOpenSearch,
  unreadNotificationCount = 0,
}: HomeScreenProps) {
  const { t } = useAppLanguage();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const [stories, setStories] = useState<StoryRailItem[]>([]);
  const [storiesCursor, setStoriesCursor] = useState<string | null>(null);
  const [hasMoreStories, setHasMoreStories] = useState(true);
  const [isLoadingMoreStories, setIsLoadingMoreStories] = useState(false);
  const isStoriesMountedRef = useRef(true);
  const isLoadingMoreStoriesRef = useRef(false);
  const {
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
    setFeedScrollEnabled,
    setShareMessage,
    shareMessage,
    submitShare,
    viewabilityConfigRef,
    visibleFeedEntryIds,
  } = useContentFeed({
    loadInitial: getFeedItems,
    loadMore: getFeedItems,
    onOpenEditContent,
  });

  const handleFeedMoreOptionBlock = async () => {
    const blockedUsername = await handleMoreOptionBlock();

    if (!blockedUsername) {
      return;
    }

    setStories((currentStories) =>
      removeStoriesByUsername(currentStories, blockedUsername),
    );
  };

  const handleAuthorPress = async (username: string) => {
    const trimmedUsername = username.trim();

    if (!trimmedUsername) {
      return;
    }

    try {
      const ownUsername =
        currentProfile?.username?.trim() ||
        (await getCurrentProfile()).username.trim();

      if (ownUsername.toLowerCase() === trimmedUsername.toLowerCase()) {
        onOpenProfile();
        return;
      }

      const viewedProfile = await getProfileByUsername(trimmedUsername);
      onOpenViewedProfile(viewedProfile);
    } catch (error) {
      Alert.alert(t("profile_open_profile_failed"), getErrorMessage(error));
    }
  };

  const getMoreOptionPopoverStyle = () => {
    if (!activeMoreOption) {
      return styles.moreOptionPopover;
    }

    const popoverWidth = 192;
    const popoverHeight = 104;
    const edgePadding = 12;
    const verticalOffset = 8;
    const { anchor } = activeMoreOption;

    const left = Math.min(
      Math.max(anchor.x + anchor.width - popoverWidth, edgePadding),
      windowWidth - popoverWidth - edgePadding,
    );
    const top = Math.min(
      Math.max(anchor.y + anchor.height + verticalOffset, edgePadding),
      windowHeight - popoverHeight - edgePadding,
    );

    return [styles.moreOptionPopover, { left, top }];
  };

  useEffect(() => {
    isStoriesMountedRef.current = true;

    const loadStories = async () => {
      try {
        const storiesResult = await getFriendStories();

        if (!isStoriesMountedRef.current) {
          return;
        }

        startTransition(() => {
          setStories(mapStoryItems(storiesResult.stories));
          setStoriesCursor(storiesResult.cursor);
          setHasMoreStories(Boolean(storiesResult.cursor));
        });
      } catch {
        if (!isStoriesMountedRef.current) {
          return;
        }

        startTransition(() => {
          setStories([]);
          setStoriesCursor(null);
          setHasMoreStories(false);
        });
      }
    };

    void loadStories();

    return () => {
      isStoriesMountedRef.current = false;
    };
  }, []);

  const loadMoreStories = async () => {
    if (
      isLoading ||
      isLoadingMoreStoriesRef.current ||
      !hasMoreStories ||
      !storiesCursor
    ) {
      return;
    }

    isLoadingMoreStoriesRef.current = true;
    setIsLoadingMoreStories(true);

    try {
      const nextStoriesResult = await getFriendStories(storiesCursor);

      if (!isStoriesMountedRef.current) {
        return;
      }

      setStories((currentStories) => [
        ...currentStories,
        ...mapStoryItems(nextStoriesResult.stories),
      ]);
      setStoriesCursor(nextStoriesResult.cursor);
      setHasMoreStories(Boolean(nextStoriesResult.cursor));
    } finally {
      isLoadingMoreStoriesRef.current = false;

      if (isStoriesMountedRef.current) {
        setIsLoadingMoreStories(false);
      }
    }
  };

  const visibleStories = dedupeStoriesByUser(stories);

  const listHeader = (
    <View style={styles.storiesSection}>
      <StoriesRail
        isLoadingMore={isLoadingMoreStories}
        onCreatePress={onOpenCreateStory}
        stories={visibleStories.map((story, index) => ({
          ...story,
          onPress: () => {
            onOpenStory(visibleStories, index);
          },
        }))}
        onEndReached={() => {
          void loadMoreStories();
        }}
      />
    </View>
  );

  const listFooter = isLoadingMore ? (
    <View style={styles.footerState}>
      <ActivityIndicator color={COLORS.primary} size="small" />
    </View>
  ) : loadMoreError ? (
    <View style={styles.footerState}>
      <Text style={styles.footerStateText}>{loadMoreError}</Text>
    </View>
  ) : null;

  const listEmpty = (
    <View style={styles.emptyState}>
      <View>
        {isLoading ? (
          <View style={styles.footerState}>
            <ActivityIndicator color={COLORS.primary} size="small" />
          </View>
        ) : (
          <Text style={styles.emptyStateText}>
            {loadError ?? t("home_feed_empty")}
          </Text>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.mainScreen}>
      <View style={styles.header}>
        <AppLogo style={styles.logo} />

        <View style={styles.headerActions}>
          <Pressable
            onPress={onOpenSearch}
            style={({ pressed }) => [
              styles.headerIconButton,
              pressed && styles.headerIconButtonPressed,
            ]}
          >
            <Ionicons color={COLORS.white} name="search-outline" size={20} />
          </Pressable>
        </View>
      </View>

      <ContentFeedList
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        ListHeaderComponent={listHeader}
        bounces={false}
        contentContainerStyle={[
          styles.feedContent,
          feedEntries.length === 0 && styles.feedContentEmpty,
        ]}
        entries={feedEntries}
        scrollEnabled={isFeedScrollEnabled}
        showsVerticalScrollIndicator={false}
        viewabilityConfig={viewabilityConfigRef.current}
        visibleEntryIds={visibleFeedEntryIds}
        onArticleMorePress={(entry, anchor) => {
          openMoreOptions(
            entry.article.id,
            entry.article.isOwner,
            "article",
            anchor,
            entry.article.author.username,
            entry.article.text,
            Boolean(entry.article.isPinned),
            entry.article.id,
          );
        }}
        onAuthorPress={(author) => {
          void handleAuthorPress(author.username);
        }}
        onCommentPress={(entry) => {
          onOpenDetailPost(entry.article);
        }}
        onMediaPress={(entry, mediaIndex) => {
          onOpenMediaViewer({
            author: entry.article.author,
            createdAt: entry.article.createdAt,
            initialIndex: mediaIndex,
            mediaFiles: entry.article.mediaFiles,
            updatedAt: entry.article.updatedAt,
          });
        }}
        onEndReached={() => {
          void loadMoreFeed();
        }}
        onEntryPickerVisibilityChange={(visible) => {
          setFeedScrollEnabled(!visible);
        }}
        onEntryReactionPress={(entry) => {
          void handleReactionTap(entry.article.id);
        }}
        onEntryReactionSelect={(entry, reaction) => {
          void handleReactionSelect(entry.article.id, reaction);
        }}
        onEntrySavePress={(entry) => {
          void handleSavePress(entry.article.id);
        }}
        onEntrySharePress={(entry) => {
          void handleSharePress(entry.article.id);
        }}
        onShareEntryMorePress={(entry, anchor) => {
          openMoreOptions(
            entry.shareId,
            currentProfile?.username === entry.sharer.username,
            "share",
            anchor,
            entry.sharer.username,
            entry.shareMessage,
            false,
            entry.article.id,
          );
        }}
        onViewableItemsChanged={onViewableItemsChangedRef.current}
      />

      <BottomNav
        active="home"
        onCreatePress={onOpenCreateContent}
        onHomePress={() => undefined}
        onNotificationPress={onOpenNotification}
        onProfilePress={onOpenProfile}
        onReelPress={onOpenReel}
        unreadNotificationCount={unreadNotificationCount}
      />

      <Modal
        animationType="fade"
        onRequestClose={closeMoreOptions}
        transparent
        visible={Boolean(activeMoreOption)}
      >
        <View style={styles.moreOptionOverlay}>
          <Pressable onPress={closeMoreOptions} style={styles.moreOptionBackdrop} />
          {activeMoreOption ? (
            <MoreOptionPopover
              isOwner={activeMoreOption.isOwner}
              onBlockPress={() => {
                void handleFeedMoreOptionBlock();
              }}
              onDeletePress={() => {
                void handleMoreOptionDelete();
              }}
              onEditPress={handleMoreOptionEdit}
              onPinPress={() => {
                void handleMoreOptionPin();
              }}
              onReportPress={handleMoreOptionReport}
              pinLabel={
                activeMoreOption.isPinned ? t("common_unpin_post") : t("common_pin_post")
              }
              showPinAction={activeMoreOption.target === "article"}
              style={getMoreOptionPopoverStyle()}
            />
          ) : null}
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={closeSharePopup}
        transparent
        visible={Boolean(activeShareTarget)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.sharePopupOverlay}
        >
          <Pressable onPress={closeSharePopup} style={styles.sharePopupBackdrop} />
          {activeShareTarget ? (
            <SharePopup
              isSubmitting={isShareSubmitting}
              message={shareMessage}
              onChangeMessage={setShareMessage}
              onSharePress={() => {
                void submitShare();
              }}
              style={styles.sharePopupSheet}
              user={{
                avatarUrl: currentProfile?.avatarUrl ?? "",
                displayName: currentProfile?.displayName || t("common_you"),
              }}
            />
          ) : null}
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainScreen: {
    flex: 1,
    backgroundColor: COLORS.screen,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    minHeight: 73,
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.header,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  logo: {
    fontSize: 32,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerIconButtonPressed: {
    opacity: 0.72,
  },
  feedContent: {
    paddingBottom: 132,
  },
  feedContentEmpty: {
    flexGrow: 1,
  },
  storiesSection: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  emptyState: {
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  emptyStateText: {
    color: COLORS.subtle,
    fontSize: 14,
    textAlign: "center",
  },
  footerState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  footerStateText: {
    color: COLORS.subtle,
    fontSize: 13,
    textAlign: "center",
  },
  moreOptionOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.18)",
  },
  moreOptionBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  moreOptionPopover: {
    position: "absolute",
  },
  sharePopupOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.28)",
  },
  sharePopupBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sharePopupSheet: {
    marginTop: "auto",
  },
});
