import { Feather, Ionicons } from "@expo/vector-icons";
import { ResizeMode, Video } from "expo-av";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getErrorMessage } from "../api/auth";
import { getReelItems, getSearchedContents } from "../api/content";
import {
  buildRecentSearches,
  MAX_RECENT_SEARCHES,
} from "../api/recent-searches";
import {
  getCurrentProfile,
  getProfileByUsername,
  searchProfiles,
  type SearchProfile,
} from "../api/profile";
import AngryIcon from "../../assets/icons/angry-icon.svg";
import HahaIcon from "../../assets/icons/haha-icon.svg";
import LoveIcon from "../../assets/icons/love-icon.svg";
import SadIcon from "../../assets/icons/sad-icon.svg";
import ThumbsUpDefaultIcon from "../../assets/icons/thumbs-up-default-icon.svg";
import ThumbsUpIcon from "../../assets/icons/thumbs-up-icon.svg";
import WowIcon from "../../assets/icons/wow-icon.svg";
import {
  BackButton,
  BottomNav,
  ContentFeedList,
  MoreOptionPopover,
  SharePopup,
  type ArticleCardProps,
} from "../components";
import { useContentFeed } from "../hooks/useContentFeed";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";
import { buildArticle, type ContentFeedEntry } from "../utils/content-feed";
import { formatRelativeTime } from "../utils/format-time";

type SearchScreenProps = {
  onBack: () => void;
  onOpenCreateContent: () => void;
  onOpenDetailPost?: (article: Omit<ArticleCardProps, "style">) => void;
  onOpenEditContent?: (payload: {
    article: Omit<ArticleCardProps, "style">;
    contentId: number;
    initialText?: string | null;
  }) => void;
  onOpenMediaViewer?: (payload: {
    author: ArticleCardProps["author"];
    createdAt: string;
    initialIndex: number;
    mediaFiles: ArticleCardProps["mediaFiles"];
    updatedAt: string;
  }) => void;
  onOpenHome: () => void;
  onOpenNotification?: () => void;
  onOpenProfile: () => void;
  onOpenReel: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
  recentSearches: string[];
  searchQuery: string;
  setRecentSearches: (value: string[]) => void;
  setSearchQuery: (value: string) => void;
  unreadNotificationCount?: number;
};

type SearchTabKey = "featured" | "posts" | "reels" | "users";
type SearchArticle = Omit<ArticleCardProps, "style">;
type SearchPostEntry = ContentFeedEntry;

function getInitials(value: string) {
  return value
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function normalizeSearchValue(value: string) {
  return value.trim().toLowerCase();
}

function dedupeSuggestions(items: SearchProfile[]) {
  const seenUsernames = new Set<string>();

  return items.filter((item) => {
    const usernameKey = item.username.trim().toLowerCase();

    if (!usernameKey || seenUsernames.has(usernameKey)) {
      return false;
    }

    seenUsernames.add(usernameKey);
    return true;
  });
}

function dedupePostEntries(items: SearchPostEntry[]) {
  const seenIds = new Set<string>();

  return items.filter((item) => {
    if (seenIds.has(item.id)) {
      return false;
    }

    seenIds.add(item.id);
    return true;
  });
}

function dedupeArticles(items: SearchArticle[]) {
  const seenIds = new Set<number>();

  return items.filter((item) => {
    if (seenIds.has(item.id)) {
      return false;
    }

    seenIds.add(item.id);
    return true;
  });
}

function matchesQuery(values: Array<string | null | undefined>, query: string) {
  const normalizedQuery = normalizeSearchValue(query);

  if (!normalizedQuery) {
    return true;
  }

  return values.some((value) =>
    normalizeSearchValue(value ?? "").includes(normalizedQuery),
  );
}

function matchesArticle(article: SearchArticle, query: string) {
  return matchesQuery(
    [
      article.author.displayName,
      article.author.username,
      article.text,
      ...article.mentionedUsers.flatMap((user) => [
        user.displayName,
        user.username,
      ]),
    ],
    query,
  );
}

function matchesPostEntry(entry: SearchPostEntry, query: string) {
  if (entry.kind === "share") {
    return matchesQuery(
      [
        entry.shareMessage,
        entry.sharer.displayName,
        entry.sharer.username,
        entry.article.author.displayName,
        entry.article.author.username,
        entry.article.text,
        ...entry.article.mentionedUsers.flatMap((user) => [
          user.displayName,
          user.username,
        ]),
      ],
      query,
    );
  }

  return matchesArticle(entry.article, query);
}

function isVideoMedia(type: string) {
  return type.toLowerCase().startsWith("video");
}

function isImageMedia(type: string) {
  return type.toLowerCase().startsWith("image");
}

function formatMetric(value: number) {
  if (value >= 1000) {
    return `${Math.round(value / 100) / 10}k`;
  }

  return String(value);
}

function SearchReactionIcon({
  reaction,
}: {
  reaction: SearchArticle["reaction"];
}) {
  switch (reaction) {
    case "love":
      return <LoveIcon height={16} width={16} />;
    case "haha":
      return <HahaIcon height={16} width={16} />;
    case "wow":
      return <WowIcon height={16} width={16} />;
    case "sad":
      return <SadIcon height={16} width={16} />;
    case "angry":
      return <AngryIcon height={16} width={16} />;
    case "like":
      return <ThumbsUpIcon height={13.762} width={15} />;
    default:
      return <ThumbsUpDefaultIcon height={13.762} width={15} />;
  }
}

function SearchTabButton({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.tabButton}>
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
        {label}
      </Text>
      {active ? <View style={styles.tabIndicator} /> : null}
    </Pressable>
  );
}

function SearchSuggestionRow({
  item,
  onPress,
}: {
  item: SearchProfile;
  onPress: () => void;
}) {
  const { t } = useAppLanguage();
  const displayName = item.displayName.trim() || item.username;

  return (
    <Pressable onPress={onPress} style={styles.userRow}>
      <View style={styles.userLeft}>
        {item.avatarUrl ? (
          <Image source={{ uri: item.avatarUrl }} style={styles.userAvatar} />
        ) : (
          <View style={[styles.userAvatar, styles.userAvatarFallback]}>
            <Text style={styles.userAvatarText}>
              {getInitials(displayName || item.username)}
            </Text>
          </View>
        )}

        <View style={styles.userMeta}>
          <Text numberOfLines={1} style={styles.userName}>
            {displayName}
          </Text>
          <Text numberOfLines={1} style={styles.userHandle}>
            {item.username} •{" "}
            {t("search_user_followers", { count: item.followerNumber })}
          </Text>
        </View>
      </View>

      <View
        style={[styles.userAction, item.isFollowing && styles.userActionMuted]}
      >
        <Text style={styles.userActionText}>
          {item.isFollowing
            ? t("search_action_following")
            : t("search_action_follow")}
        </Text>
      </View>
    </Pressable>
  );
}

function SearchPostCard({
  entry,
  badgeLabel,
  onAuthorPress,
  onSharerPress,
  onPress,
}: {
  entry: SearchPostEntry;
  badgeLabel?: string;
  onAuthorPress: () => void;
  onSharerPress?: () => void;
  onPress: () => void;
}) {
  const { t } = useAppLanguage();
  const article = entry.article;
  const primaryMedia = [...article.mediaFiles].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  )[0];
  const displayName = article.author.displayName || article.author.username;
  const shareTime =
    entry.kind === "share" ? formatRelativeTime(entry.sharedAt, t) : null;

  return (
    <Pressable onPress={onPress} style={styles.postCard}>
      {entry.kind === "share" ? (
        <View style={styles.shareMetaWrap}>
          <Pressable onPress={onSharerPress} style={styles.shareMetaRow}>
            <Text numberOfLines={1} style={styles.shareMetaName}>
              {entry.sharer.displayName || entry.sharer.username}
            </Text>
            <Text style={styles.shareMetaBadge}>{t("search_share_badge")}</Text>
            {shareTime ? (
              <Text numberOfLines={1} style={styles.shareMetaTime}>
                • {shareTime}
              </Text>
            ) : null}
          </Pressable>
          {entry.shareMessage ? (
            <Text numberOfLines={2} style={styles.shareMessage}>
              {entry.shareMessage}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.postHeader}>
        <Pressable onPress={onAuthorPress} style={styles.postAuthorBlock}>
          {article.author.avatarUrl ? (
            <Image
              source={{ uri: article.author.avatarUrl }}
              style={styles.postAvatar}
            />
          ) : (
            <View style={[styles.postAvatar, styles.userAvatarFallback]}>
              <Text style={styles.userAvatarText}>
                {getInitials(displayName || article.author.username)}
              </Text>
            </View>
          )}

          <View style={styles.postMeta}>
            <View style={styles.postTopRow}>
              <Text numberOfLines={1} style={styles.postAuthorName}>
                {displayName}
              </Text>
              <Text numberOfLines={1} style={styles.postTime}>
                •{" "}
                {formatRelativeTime(article.updatedAt || article.createdAt, t)}
              </Text>
            </View>
            {badgeLabel ? (
              <Text style={styles.postBadge}>{badgeLabel}</Text>
            ) : null}
          </View>
        </Pressable>

        <Ionicons color={COLORS.subtle} name="ellipsis-horizontal" size={16} />
      </View>

      {article.mentionedUsers.length > 0 ? (
        <View style={styles.tagRow}>
          {article.mentionedUsers.slice(0, 3).map((user) => (
            <View key={user.username} style={styles.tagChip}>
              <Text style={styles.tagText}>@{user.username}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {article.text ? (
        <Text numberOfLines={3} style={styles.postText}>
          {article.text}
        </Text>
      ) : null}

      {primaryMedia ? (
        <View style={styles.mediaFrame}>
          {isImageMedia(primaryMedia.type) ? (
            <Image
              source={{ uri: primaryMedia.url }}
              style={styles.mediaImage}
            />
          ) : isVideoMedia(primaryMedia.type) ? (
            <Video
              isLooping
              isMuted
              resizeMode={ResizeMode.COVER}
              shouldPlay
              source={{ uri: primaryMedia.url }}
              style={styles.mediaImage}
              useNativeControls={false}
            />
          ) : (
            <View style={styles.mediaPlaceholder}>
              <Ionicons color={COLORS.primary} name="document" size={28} />
              <Text style={styles.mediaPlaceholderText}>
                {t("search_media_label")}
              </Text>
            </View>
          )}
        </View>
      ) : null}

      <View style={styles.metricRow}>
        <View style={styles.metricCell}>
          <SearchReactionIcon reaction={article.reaction} />
          <Text
            style={[
              styles.metricText,
              article.reaction && styles.metricTextActive,
            ]}
          >
            {formatMetric(article.reactionNumber)}
          </Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricCell}>
          <Ionicons color={COLORS.muted} name="chatbubble-outline" size={18} />
          <Text style={styles.metricText}>
            {formatMetric(article.commentNumber)}
          </Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricCell}>
          <Feather color={COLORS.muted} name="share-2" size={18} />
          <Text style={styles.metricText}>
            {formatMetric(article.shareNumber)}
          </Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricCell}>
          <Ionicons
            color={article.isSaved ? COLORS.primary : COLORS.muted}
            name={article.isSaved ? "bookmark" : "bookmark-outline"}
            size={18}
          />
          <Text
            style={[
              styles.metricText,
              article.isSaved && styles.metricTextActive,
            ]}
          >
            {formatMetric(article.saveNumber)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export function SearchScreen({
  onBack,
  onOpenCreateContent,
  onOpenDetailPost,
  onOpenEditContent,
  onOpenMediaViewer,
  onOpenHome,
  onOpenNotification,
  onOpenProfile,
  onOpenReel,
  onOpenViewedProfile,
  recentSearches,
  searchQuery,
  setRecentSearches,
  setSearchQuery,
  unreadNotificationCount = 0,
}: SearchScreenProps) {
  const { t } = useAppLanguage();
  const [activeTab, setActiveTab] = useState<SearchTabKey>("featured");
  const [isResultLoading, setIsResultLoading] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isSuggestionLoading, setIsSuggestionLoading] = useState(false);
  const [postSearchCursor, setPostSearchCursor] = useState<string | null>(null);
  const [reelResults, setReelResults] = useState<SearchArticle[]>([]);
  const [resultError, setResultError] = useState<string | null>(null);
  const [submittedQuery, setSubmittedQuery] = useState(() =>
    searchQuery.trim(),
  );
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [suggestionResults, setSuggestionResults] = useState<SearchProfile[]>(
    [],
  );
  const [userResults, setUserResults] = useState<SearchProfile[]>([]);

  const trimmedSearchQuery = searchQuery.trim();
  const hasSearchQuery = trimmedSearchQuery.length > 0;
  const hasSubmittedSearch = submittedQuery.trim().length > 0;
  const { height: windowHeight, width: windowWidth } = Dimensions.get("window");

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
    isLoading: isPostsLoading,
    isLoadingMore: isLoadingMorePosts,
    isShareSubmitting,
    loadError: postLoadError,
    loadMoreError: postLoadMoreError,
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
    loadInitial: async () => {
      const nextQuery = submittedQuery.trim();

      if (!nextQuery) {
        setPostSearchCursor(null);
        return {
          hasMore: false,
          items: [],
        };
      }

      const result = await getSearchedContents({ key: nextQuery });
      setPostSearchCursor(result.cursor ?? null);

      return {
        hasMore: Boolean(result.cursor),
        items: result.items,
      };
    },
    loadMore: async () => {
      const nextQuery = submittedQuery.trim();

      if (!nextQuery || !postSearchCursor) {
        return {
          hasMore: false,
          items: [],
        };
      }

      const result = await getSearchedContents({
        cursor: postSearchCursor,
        key: nextQuery,
      });
      setPostSearchCursor(result.cursor ?? null);

      return {
        hasMore: Boolean(result.cursor),
        items: result.items,
      };
    },
    onOpenEditContent: onOpenEditContent ?? (() => undefined),
    reloadDeps: [submittedQuery],
  });

  const postResults = useMemo(
    () =>
      dedupePostEntries(
        feedEntries.filter((entry) => matchesPostEntry(entry, submittedQuery)),
      ),
    [feedEntries, submittedQuery],
  );

  useEffect(() => {
    if (!trimmedSearchQuery) {
      setSubmittedQuery("");
      setActiveTab("featured");
    }
  }, [trimmedSearchQuery]);

  useEffect(() => {
    let isCancelled = false;

    if (!trimmedSearchQuery || hasSubmittedSearch) {
      setSuggestionResults([]);
      setSuggestionError(null);
      setIsSuggestionLoading(false);
      return () => {
        isCancelled = true;
      };
    }

    const timeoutId = setTimeout(async () => {
      setIsSuggestionLoading(true);
      setSuggestionError(null);

      try {
        const result = await searchProfiles({ key: trimmedSearchQuery });

        if (!isCancelled) {
          setSuggestionResults(dedupeSuggestions(result.searchProfiles));
        }
      } catch (error) {
        if (!isCancelled) {
          setSuggestionResults([]);
          setSuggestionError(getErrorMessage(error));
        }
      } finally {
        if (!isCancelled) {
          setIsSuggestionLoading(false);
        }
      }
    }, 400);

    return () => {
      isCancelled = true;
      clearTimeout(timeoutId);
    };
  }, [hasSubmittedSearch, trimmedSearchQuery]);

  useEffect(() => {
    let isCancelled = false;

    if (!hasSubmittedSearch) {
      setUserResults([]);
      setReelResults([]);
      setResultError(null);
      setIsResultLoading(false);
      return () => {
        isCancelled = true;
      };
    }

    const loadResults = async () => {
      setIsResultLoading(true);
      setResultError(null);

      const [usersResult, reelsResult] = await Promise.allSettled([
        searchProfiles({ key: submittedQuery }),
        getReelItems(),
      ]);

      if (isCancelled) {
        return;
      }

      if (usersResult.status === "fulfilled") {
        setUserResults(dedupeSuggestions(usersResult.value.searchProfiles));
      } else {
        setUserResults([]);
      }

      if (reelsResult.status === "fulfilled") {
        const nextReels = reelsResult.value
          .map((item, index) => buildArticle(item, index + 1))
          .filter((article) =>
            article.mediaFiles.some((mediaFile) =>
              isVideoMedia(mediaFile.type),
            ),
          )
          .filter((article) => matchesArticle(article, submittedQuery));

        setReelResults(dedupeArticles(nextReels));
      } else {
        setReelResults([]);
      }

      if (
        usersResult.status === "rejected" &&
        reelsResult.status === "rejected"
      ) {
        setResultError(getErrorMessage(usersResult.reason));
      } else {
        setResultError(null);
      }

      setIsResultLoading(false);
    };

    void loadResults();

    return () => {
      isCancelled = true;
    };
  }, [hasSubmittedSearch, submittedQuery]);

  const featuredUsers = userResults.slice(0, 3);
  const visibleRecentSearches = useMemo(
    () => recentSearches.slice(0, MAX_RECENT_SEARCHES),
    [recentSearches],
  );
  const shouldShowSuggestionSection =
    hasSearchQuery &&
    (isSuggestionLoading ||
      Boolean(suggestionError) ||
      suggestionResults.length > 0);

  const submitSearch = (nextQuery?: string) => {
    const normalizedQuery = (nextQuery ?? searchQuery).trim();

    if (!normalizedQuery) {
      return;
    }

    setSearchQuery(normalizedQuery);
    setSubmittedQuery(normalizedQuery);
    setActiveTab("featured");
    setRecentSearches(buildRecentSearches(normalizedQuery, recentSearches));
  };

  const handleOpenProfile = async (username: string) => {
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

      const nextViewedProfile = await getProfileByUsername(trimmedUsername);
      onOpenViewedProfile?.(nextViewedProfile);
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

  const renderPosts = (
    items: SearchPostEntry[] | SearchArticle[],
    badgeLabel?: string,
  ) =>
    items.length > 0 ? (
      <View>
        {items.map((item) => {
          const entry: SearchPostEntry =
            "kind" in item
              ? item
              : {
                  article: item,
                  id: `${badgeLabel ?? "post"}-${item.id}`,
                  kind: "article",
                };

          return (
            <SearchPostCard
              badgeLabel={badgeLabel}
              entry={entry}
              key={entry.id}
              onAuthorPress={() => {
                void handleOpenProfile(entry.article.author.username);
              }}
              onPress={
                badgeLabel === "Reel"
                  ? onOpenReel
                  : () => onOpenDetailPost?.(entry.article)
              }
              onSharerPress={
                entry.kind === "share"
                  ? () => {
                      void handleOpenProfile(entry.sharer.username);
                    }
                  : undefined
              }
            />
          );
        })}
      </View>
    ) : (
      <View style={styles.stateWrap}>
        <Text style={styles.stateText}>
          {badgeLabel === "Reel"
            ? t("search_not_found_reels")
            : t("search_not_found_posts")}
        </Text>
      </View>
    );

  const renderPostLoadMore = () =>
    postSearchCursor ? (
      <View style={styles.loadMoreWrap}>
        <Pressable
          disabled={isLoadingMorePosts}
          onPress={() => {
            void loadMoreFeed();
          }}
          style={[
            styles.loadMoreButton,
            isLoadingMorePosts && styles.loadMoreButtonDisabled,
          ]}
        >
          {isLoadingMorePosts ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <Text style={styles.loadMoreButtonText}>
              {t("search_load_more_posts")}
            </Text>
          )}
        </Pressable>
        {postLoadMoreError ? (
          <Text style={styles.loadMoreErrorText}>{postLoadMoreError}</Text>
        ) : null}
      </View>
    ) : null;

  const postListFooter = isLoadingMorePosts ? (
    <View style={styles.footerState}>
      <ActivityIndicator color={COLORS.primary} size="small" />
    </View>
  ) : postLoadMoreError ? (
    <View style={styles.footerState}>
      <Text style={styles.footerStateText}>{postLoadMoreError}</Text>
    </View>
  ) : null;

  const postListEmpty = (
    <View style={styles.emptyState}>
      {isPostsLoading ? (
        <View style={styles.footerState}>
          <ActivityIndicator color={COLORS.primary} size="small" />
        </View>
      ) : (
        <Text style={styles.emptyStateText}>
          {postLoadError ?? t("search_not_found_posts")}
        </Text>
      )}
    </View>
  );

  const featuredListHeader = (
    <View>
      {isResultLoading && featuredUsers.length === 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("search_section_users")}</Text>
          </View>
          <View style={styles.stateWrap}>
            <ActivityIndicator color={COLORS.primary} size="small" />
          </View>
        </View>
      ) : resultError && featuredUsers.length === 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("search_section_users")}</Text>
          </View>
          <Text style={styles.sectionMessage}>{resultError}</Text>
        </View>
      ) : featuredUsers.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("search_section_users")}</Text>
            <Pressable onPress={() => setActiveTab("users")}>
              <Text style={styles.viewAllText}>{t("search_view_all")}</Text>
            </Pressable>
          </View>
          {featuredUsers.map((item) => (
            <SearchSuggestionRow
              item={item}
              key={item.username}
              onPress={() => {
                void handleOpenProfile(item.username);
              }}
            />
          ))}
        </View>
      ) : null}

      <View>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t("search_section_posts")}</Text>
          {postResults.length > 0 ? (
            <Pressable onPress={() => setActiveTab("posts")}>
              <Text style={styles.viewAllText}>{t("search_view_all")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );

  const renderResults = () => {
    if (activeTab === "users" && isResultLoading) {
      return (
        <View style={styles.stateWrap}>
          <ActivityIndicator color={COLORS.primary} size="small" />
        </View>
      );
    }

    if (activeTab === "users" && resultError) {
      return (
        <View style={styles.stateWrap}>
          <Text style={styles.stateText}>{resultError}</Text>
        </View>
      );
    }

    if (activeTab === "users") {
      return userResults.length > 0 ? (
        <View>
          {userResults.map((item) => (
            <SearchSuggestionRow
              item={item}
              key={item.username}
              onPress={() => {
                void handleOpenProfile(item.username);
              }}
            />
          ))}
        </View>
      ) : (
        <View style={styles.stateWrap}>
          <Text style={styles.stateText}>{t("search_not_found_users")}</Text>
        </View>
      );
    }

    if (activeTab === "reels" && isResultLoading) {
      return (
        <View style={styles.stateWrap}>
          <ActivityIndicator color={COLORS.primary} size="small" />
        </View>
      );
    }

    if (activeTab === "reels" && resultError) {
      return (
        <View style={styles.stateWrap}>
          <Text style={styles.stateText}>{resultError}</Text>
        </View>
      );
    }

    if (activeTab === "reels") {
      return renderPosts(reelResults, "Reel");
    }

    return null;
  };

  return (
    <View style={styles.mainScreen}>
      <View style={styles.header}>
        <BackButton color={COLORS.muted} onPress={onBack} />

        <View
          style={[
            styles.searchBar,
            (isSearchFocused || hasSearchQuery) && styles.searchBarActive,
          ]}
        >
          <Ionicons color={COLORS.primary} name="search-outline" size={16} />
          <TextInput
            placeholder={t("search_placeholder")}
            placeholderTextColor={COLORS.subtle}
            returnKeyType="search"
            selectionColor={COLORS.primary}
            style={styles.searchInput}
            value={searchQuery}
            onBlur={() => setIsSearchFocused(false)}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onSubmitEditing={() => submitSearch()}
          />

          {searchQuery.length > 0 ? (
            <Pressable
              hitSlop={10}
              onPress={() => {
                setSearchQuery("");
                setSubmittedQuery("");
                setActiveTab("featured");
              }}
              style={styles.clearSearchButton}
            >
              <Ionicons color={COLORS.muted} name="close" size={16} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {hasSubmittedSearch ? (
        <>
          <View style={styles.tabsBar}>
            <SearchTabButton
              active={activeTab === "featured"}
              label={t("search_tab_featured")}
              onPress={() => setActiveTab("featured")}
            />
            <SearchTabButton
              active={activeTab === "posts"}
              label={t("search_tab_posts")}
              onPress={() => setActiveTab("posts")}
            />
            <SearchTabButton
              active={activeTab === "users"}
              label={t("search_tab_users")}
              onPress={() => setActiveTab("users")}
            />
            <SearchTabButton
              active={activeTab === "reels"}
              label={t("search_tab_reels")}
              onPress={() => setActiveTab("reels")}
            />
          </View>

          {activeTab === "posts" || activeTab === "featured" ? (
            <ContentFeedList
              ListEmptyComponent={postListEmpty}
              ListFooterComponent={postListFooter}
              ListHeaderComponent={
                activeTab === "featured" ? featuredListHeader : undefined
              }
              bounces={false}
              contentContainerStyle={[
                styles.feedContent,
                postResults.length === 0 && styles.feedContentEmpty,
              ]}
              entries={postResults}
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
                void handleOpenProfile(author.username);
              }}
              onCommentPress={(entry) => {
                onOpenDetailPost?.(entry.article);
              }}
              onMediaPress={
                onOpenMediaViewer
                  ? (entry, mediaIndex) => {
                      onOpenMediaViewer({
                        author: entry.article.author,
                        createdAt: entry.article.createdAt,
                        initialIndex: mediaIndex,
                        mediaFiles: entry.article.mediaFiles,
                        updatedAt: entry.article.updatedAt,
                      });
                    }
                  : undefined
              }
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
          ) : (
            <ScrollView
              bounces={false}
              contentContainerStyle={styles.resultsContent}
              scrollEnabled={isFeedScrollEnabled}
              showsVerticalScrollIndicator={false}
            >
              {renderResults()}
            </ScrollView>
          )}
        </>
      ) : (
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.searchContent}
          showsVerticalScrollIndicator={false}
        >
          {shouldShowSuggestionSection ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {t("search_suggestion_section")}
                </Text>
              </View>

              {isSuggestionLoading ? (
                <View style={styles.stateWrap}>
                  <ActivityIndicator color={COLORS.primary} size="small" />
                </View>
              ) : suggestionError ? (
                <Text style={styles.sectionMessage}>{suggestionError}</Text>
              ) : suggestionResults.length > 0 ? (
                suggestionResults.map((item) => (
                  <SearchSuggestionRow
                    item={item}
                    key={item.username}
                    onPress={() => submitSearch(item.username)}
                  />
                ))
              ) : null}
            </View>
          ) : null}

          <View
            style={[
              styles.section,
              shouldShowSuggestionSection && styles.sectionBorderTop,
            ]}
          >
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {t("search_recent_section")}
              </Text>
              {recentSearches.length > 0 ? (
                <Pressable onPress={() => setRecentSearches([])}>
                  <Text style={styles.clearAllText}>
                    {t("search_clear_all")}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {visibleRecentSearches.length > 0 ? (
              visibleRecentSearches.map((term) => (
                <View key={term} style={styles.recentRow}>
                  <Pressable
                    onPress={() => submitSearch(term)}
                    style={styles.recentLeft}
                  >
                    <Feather color={COLORS.muted} name="clock" size={18} />
                    <Text style={styles.recentText}>{term}</Text>
                  </Pressable>

                  <Pressable
                    hitSlop={10}
                    onPress={() =>
                      setRecentSearches(
                        recentSearches.filter((item) => item !== term),
                      )
                    }
                    style={styles.recentRemoveButton}
                  >
                    <Feather color={COLORS.muted} name="x" size={18} />
                  </Pressable>
                </View>
              ))
            ) : (
              <View style={styles.stateWrap}>
                <Text style={styles.stateText}>{t("search_recent_empty")}</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <Modal
        animationType="fade"
        onRequestClose={closeMoreOptions}
        transparent
        visible={Boolean(activeMoreOption)}
      >
        <View style={styles.moreOptionOverlay}>
          <Pressable
            onPress={closeMoreOptions}
            style={styles.moreOptionBackdrop}
          />
          {activeMoreOption ? (
            <MoreOptionPopover
              isOwner={activeMoreOption.isOwner}
              onBlockPress={() => {
                void handleMoreOptionBlock();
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
                activeMoreOption.isPinned
                  ? t("common_unpin_post")
                  : t("common_pin_post")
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
          <Pressable
            onPress={closeSharePopup}
            style={styles.sharePopupBackdrop}
          />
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

      <BottomNav
        active="home"
        onCreatePress={onOpenCreateContent}
        onHomePress={onOpenHome}
        onNotificationPress={onOpenNotification}
        onProfilePress={onOpenProfile}
        onReelPress={onOpenReel}
        unreadNotificationCount={unreadNotificationCount}
      />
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
    paddingTop: 16,
    paddingBottom: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.header,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchBar: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: COLORS.panel,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 12,
    paddingRight: 10,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  searchBarActive: {
    borderColor: "rgba(59,130,246,0.7)",
  },
  searchInput: {
    flex: 1,
    height: 40,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  clearSearchButton: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  tabsBar: {
    flexDirection: "row",
    backgroundColor: COLORS.header,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  tabLabel: {
    color: COLORS.subtle,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  tabLabelActive: {
    color: COLORS.primary,
  },
  tabIndicator: {
    position: "absolute",
    left: "25%",
    right: "25%",
    bottom: 0,
    height: 2,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  searchContent: {
    paddingBottom: 132,
  },
  resultsContent: {
    paddingBottom: 132,
    paddingTop: 8,
  },
  feedContent: {
    paddingBottom: 132,
  },
  feedContentEmpty: {
    flexGrow: 1,
  },
  section: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(45,55,72,0.5)",
    paddingBottom: 17,
  },
  sectionBorderTop: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },

  sectionTitle: {
    color: COLORS.subtle,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  sectionMessage: {
    color: COLORS.subtle,
    fontSize: 14,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  viewAllText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "600",
  },
  userRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  userLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
  },
  userAvatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panelAlt,
  },
  userAvatarText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  userMeta: {
    flex: 1,
    gap: 2,
  },
  userName: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  userHandle: {
    color: COLORS.muted,
    fontSize: 12,
  },
  userAction: {
    minWidth: 86,
    minHeight: 32,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  userActionMuted: {
    backgroundColor: COLORS.panel,
  },
  userActionText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  postCard: {
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 17,
  },
  shareMetaWrap: {
    gap: 6,
  },
  shareMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  shareMetaName: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  shareMetaBadge: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  shareMetaTime: {
    color: COLORS.muted,
    fontSize: 12,
  },
  shareMessage: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  postAuthorBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 12,
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
  },
  postMeta: {
    flex: 1,
    gap: 4,
  },
  postTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  postAuthorName: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  postTime: {
    color: COLORS.muted,
    fontSize: 12,
  },
  postBadge: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 4,
  },
  tagChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2D3748",
    backgroundColor: "#1B2331",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  tagText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "500",
  },
  postText: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  mediaFrame: {
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2D3748",
    backgroundColor: "#1E293B",
  },
  mediaImage: {
    width: "100%",
    aspectRatio: 2560 / 1440,
  },
  mediaPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 42,
  },
  mediaPlaceholderText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 8,
  },
  metricCell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  metricDivider: {
    width: 1,
    alignSelf: "stretch",
    backgroundColor: "rgba(45,55,72,0.3)",
  },
  metricText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  metricTextActive: {
    color: COLORS.primary,
  },
  recentRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  recentLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 12,
  },
  recentText: {
    color: COLORS.text,
    fontSize: 14,
    flexShrink: 1,
  },
  recentRemoveButton: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  clearAllText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  stateWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  stateText: {
    color: COLORS.subtle,
    fontSize: 14,
    textAlign: "center",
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
  loadMoreWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  loadMoreButton: {
    minHeight: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
  },
  loadMoreButtonDisabled: {
    opacity: 0.72,
  },
  loadMoreButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  loadMoreErrorText: {
    color: COLORS.subtle,
    fontSize: 12,
    textAlign: "center",
    paddingTop: 8,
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
