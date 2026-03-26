import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { getErrorMessage } from "../api/auth";
import {
  followUser,
  getFollowingCount,
  getFollowingCountByUsername,
  getFollowings,
  unfollowUser,
} from "../api/follow";
import {
  getCurrentProfile,
  getProfileByUsername,
  type SearchProfile,
} from "../api/profile";
import { BackButton } from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

type FollowingListScreenProps = {
  initialCount?: number;
  onBack: () => void;
  onOpenOwnProfile?: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
  username?: string;
};

type FollowingItem = Awaited<
  ReturnType<typeof getFollowings>
>["followingList"][number];

function normalizeCanFollow(value: FollowingItem["canFollow"]) {
  return typeof value === "boolean" ? value : null;
}

function getInitials(value: string) {
  return value
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function dedupeFollowings(items: FollowingItem[]) {
  const seenUsernames = new Set<string>();

  return items.filter((item) => {
    const username = item.followee.username?.trim().toLowerCase() ?? "";

    if (!username || seenUsernames.has(username)) {
      return false;
    }

    seenUsernames.add(username);
    return true;
  });
}

function FollowingRow({
  onOpenProfile,
  isSubmitting,
  item,
  onToggleFollow,
}: {
  isSubmitting: boolean;
  item: FollowingItem;
  onOpenProfile: () => void;
  onToggleFollow: () => void;
}) {
  const { t } = useAppLanguage();
  const username = item.followee.username?.trim() ?? "";
  const displayName = item.followee.displayName?.trim() || username;
  const avatarUrl = item.followee.avatarUrl?.trim() ?? "";
  const canFollow = normalizeCanFollow(item.canFollow);
  const isFollowing = canFollow === false;

  return (
    <View style={styles.followingRow}>
      <Pressable
        onPress={onOpenProfile}
        style={({ pressed }) => [
          styles.followingMain,
          pressed && styles.userItemPressed,
        ]}
      >
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.followingAvatar} />
        ) : (
          <View style={[styles.followingAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarFallbackText}>
              {getInitials(displayName)}
            </Text>
          </View>
        )}

        <View style={styles.followingContent}>
          <Text numberOfLines={1} style={styles.followingName}>
            {displayName}
          </Text>
          {username ? (
            <Text numberOfLines={1} style={styles.followingSubtitle}>
              {username}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {canFollow !== null ? (
        <Pressable
          disabled={isSubmitting}
          onPress={onToggleFollow}
          style={({ pressed }) => [
            styles.unfollowButton,
            !isFollowing && styles.followButtonPrimary,
            isFollowing && styles.followingButtonActive,
            pressed && styles.unfollowButtonPressed,
            isSubmitting && styles.followingButtonDisabled,
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator
              color={isFollowing ? COLORS.muted : COLORS.white}
              size="small"
            />
          ) : (
            <Text
              style={[
                styles.unfollowButtonText,
                !isFollowing && styles.followButtonPrimaryText,
                isFollowing && styles.followingButtonTextActive,
              ]}
            >
              {isFollowing
                ? t("following_list_following")
                : t("following_list_follow")}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export function FollowingListScreen({
  initialCount = 0,
  onBack,
  onOpenOwnProfile,
  onOpenViewedProfile,
  username,
}: FollowingListScreenProps) {
  const { t } = useAppLanguage();
  const trimmedUsername = username?.trim() ?? "";
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [followings, setFollowings] = useState<FollowingItem[]>([]);
  const [totalFollowingCount, setTotalFollowingCount] = useState(initialCount);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingUsername, setPendingUsername] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 400);

    return () => {
      clearTimeout(timeout);
    };
  }, [searchQuery]);

  const loadFollowings = useCallback(
    async ({
      append = false,
      nextCursor,
    }: {
      append?: boolean;
      nextCursor?: string | null;
    } = {}) => {
      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setLoadError(null);
      }

      try {
        const result = await getFollowings({
          cursor: nextCursor,
          key: debouncedQuery || undefined,
          username: trimmedUsername || undefined,
        });

        setCursor(result.cursor ?? null);
        setFollowings((currentValue) =>
          append
            ? dedupeFollowings([...currentValue, ...result.followingList])
            : result.followingList,
        );

        if (!append && debouncedQuery) {
          setTotalFollowingCount(result.followingList.length);
        }
      } catch (error) {
        const message = getErrorMessage(error);

        if (append) {
          Alert.alert(t("following_list_load_more_failed"), message);
        } else {
          setLoadError(message);
          setFollowings([]);
        }
      } finally {
        if (append) {
          setIsLoadingMore(false);
        } else {
          setIsLoading(false);
        }
      }
    },
    [debouncedQuery, t, trimmedUsername],
  );

  useEffect(() => {
    setCursor(null);
    void loadFollowings();
  }, [loadFollowings]);

  useEffect(() => {
    let isCancelled = false;

    const loadFollowingCount = async () => {
      try {
        const count = trimmedUsername
          ? await getFollowingCountByUsername(trimmedUsername)
          : await getFollowingCount();

        if (!isCancelled && !debouncedQuery) {
          setTotalFollowingCount(count);
        }
      } catch {
        if (!isCancelled && initialCount <= 0 && !debouncedQuery) {
          setTotalFollowingCount(0);
        }
      }
    };

    void loadFollowingCount();

    return () => {
      isCancelled = true;
    };
  }, [debouncedQuery, initialCount, trimmedUsername]);

  const handleOpenProfile = useCallback(
    async (username: string | null | undefined) => {
      const trimmedProfileUsername = username?.trim();

      if (!trimmedProfileUsername) {
        return;
      }

      try {
        const ownUsername = (await getCurrentProfile()).username.trim();

        if (
          ownUsername &&
          ownUsername.toLowerCase() === trimmedProfileUsername.toLowerCase()
        ) {
          onOpenOwnProfile?.();
          return;
        }

        const nextViewedProfile = await getProfileByUsername(
          trimmedProfileUsername,
        );
        onOpenViewedProfile?.(nextViewedProfile);
      } catch (error) {
        Alert.alert(t("profile_open_profile_failed"), getErrorMessage(error));
      }
    },
    [onOpenOwnProfile, onOpenViewedProfile, t],
  );

  const handleLoadMore = () => {
    if (!cursor || isLoading || isLoadingMore) {
      return;
    }

    void loadFollowings({ append: true, nextCursor: cursor });
  };

  const handleToggleFollow = async (item: FollowingItem) => {
    const username = item.followee.username?.trim();
    const canFollow = normalizeCanFollow(item.canFollow);

    if (!username || canFollow === null || pendingUsername) {
      return;
    }

    setPendingUsername(username);

    try {
      if (canFollow) {
        await followUser(username);
      } else {
        await unfollowUser(username);
      }

      setFollowings((currentValue) =>
        currentValue.map((entry) =>
          entry.followee.username?.trim() === username
            ? {
                ...entry,
                canFollow: canFollow ? false : true,
              }
            : entry,
        ),
      );
    } catch (error) {
      Alert.alert(t("following_list_unfollow_failed"), getErrorMessage(error));
    } finally {
      setPendingUsername(null);
    }
  };

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t("following_list_title")}</Text>
        <Text style={styles.sectionMeta}>
          {t("following_list_total", { count: totalFollowingCount })}
        </Text>
      </View>

      <View style={styles.searchWrap}>
        <Feather
          color="#64748B"
          name="search"
          size={16}
          style={styles.searchIcon}
        />
        <TextInput
          onChangeText={setSearchQuery}
          placeholder={t("following_list_search_placeholder")}
          placeholderTextColor="#6B7280"
          selectionColor={COLORS.primary}
          style={styles.searchInput}
          value={searchQuery}
        />
      </View>
    </View>
  );

  const listEmpty = !isLoading ? (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateText}>
        {loadError ?? t("following_list_empty")}
      </Text>
    </View>
  ) : null;

  const footer = isLoadingMore ? (
    <View style={styles.footerLoading}>
      <ActivityIndicator color={COLORS.primary} size="small" />
    </View>
  ) : null;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <BackButton onPress={onBack} />
        <Text numberOfLines={1} style={styles.headerTitle}>
          {t("following_list_title")}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator color={COLORS.primary} size="small" />
        </View>
      ) : (
        <FlatList
          bounces={false}
          contentContainerStyle={styles.listContent}
          data={followings}
          keyExtractor={(item, index) =>
            `${item.followee.username?.trim() ?? "following"}-${index}`
          }
          ListEmptyComponent={listEmpty}
          ListFooterComponent={footer}
          ListHeaderComponent={listHeader}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.6}
          renderItem={({ item, index }) => (
            <>
              <FollowingRow
                isSubmitting={pendingUsername === item.followee.username?.trim()}
                item={item}
                onOpenProfile={() => {
                  void handleOpenProfile(item.followee.username);
                }}
                onToggleFollow={() => {
                  void handleToggleFollow(item);
                }}
              />
              {index < followings.length - 1 ? (
                <View style={styles.followingDivider} />
              ) : null}
            </>
          )}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.screenAlt,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 10,
    paddingRight: 16,
    paddingBottom: 10,
    paddingLeft: 16,
    backgroundColor: COLORS.screenAlt,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: COLORS.white,
    fontSize: 24,
    lineHeight: 32,
    fontFamily: TITLE_FONT,
  },
  headerSpacer: {
    width: 40,
    height: 40,
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 24,
  },
  listContent: {
    paddingTop: 24,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  listHeader: {
    gap: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
  sectionMeta: {
    color: COLORS.primary,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "700",
  },
  searchWrap: {
    position: "relative",
    justifyContent: "center",
  },
  searchIcon: {
    position: "absolute",
    left: 14,
    zIndex: 1,
  },
  searchInput: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#161E2C",
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 20,
    paddingLeft: 40,
    paddingRight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  followingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingTop: 8,
    paddingBottom: 9,
  },
  followingMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  followingDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  followingAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "#1E293B",
    backgroundColor: "#1E293B",
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },
  followingContent: {
    flex: 1,
    minWidth: 0,
  },
  userItemPressed: {
    opacity: 0.82,
  },
  followingName: {
    color: "#F1F5F9",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  followingSubtitle: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
  },
  unfollowButton: {
    minWidth: 106,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(30,41,59,0.5)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  unfollowButtonPressed: {
    opacity: 0.82,
  },
  followButtonPrimary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  followingButtonActive: {
    backgroundColor: "rgba(30,41,59,0.5)",
    borderColor: COLORS.border,
  },
  followingButtonDisabled: {
    opacity: 0.72,
  },
  unfollowButtonText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "600",
  },
  followButtonPrimaryText: {
    color: COLORS.white,
  },
  followingButtonTextActive: {
    color: COLORS.muted,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 48,
  },
  emptyStateText: {
    color: COLORS.subtle,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  footerLoading: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 20,
  },
});
