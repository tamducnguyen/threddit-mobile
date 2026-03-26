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
  getFollowerCount,
  getFollowerCountByUsername,
  getFollowers,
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

type FollowerListScreenProps = {
  initialCount?: number;
  onBack: () => void;
  onOpenOwnProfile?: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
  username?: string;
};

type FollowerItem = Awaited<
  ReturnType<typeof getFollowers>
>["followerList"][number];

type FollowerRowItem = FollowerItem & {
  isSubmitting?: boolean;
  onOpenProfile?: () => void;
  onToggleFollow?: () => void;
};

function normalizeCanFollow(value: FollowerItem["canFollow"]) {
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

function dedupeFollowers(items: FollowerItem[]) {
  const seenUsernames = new Set<string>();

  return items.filter((item) => {
    const username = item.follower.username?.trim().toLowerCase() ?? "";

    if (!username || seenUsernames.has(username)) {
      return false;
    }

    seenUsernames.add(username);
    return true;
  });
}

function FollowerRow({ item }: { item: FollowerRowItem }) {
  const { t } = useAppLanguage();
  const username = item.follower.username?.trim() ?? "";
  const displayName = item.follower.displayName?.trim() || username;
  const subtitle = username;
  const avatarUrl = item.follower.avatarUrl?.trim() ?? "";
  const canFollow = normalizeCanFollow(item.canFollow);
  const isFollowing = canFollow === false;

  return (
    <View style={styles.followerRow}>
      <Pressable
        disabled={!item.onOpenProfile}
        onPress={item.onOpenProfile}
        style={({ pressed }) => [
          styles.followerMain,
          pressed && styles.userItemPressed,
        ]}
      >
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.followerAvatar} />
        ) : (
          <View style={[styles.followerAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarFallbackText}>
              {getInitials(displayName)}
            </Text>
          </View>
        )}

        <View style={styles.followerContent}>
          <Text numberOfLines={1} style={styles.followerName}>
            {displayName}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.followerSubtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {canFollow !== null ? (
        <Pressable
          disabled={item.isSubmitting}
          onPress={item.onToggleFollow}
          style={[
            styles.followButton,
            isFollowing && styles.followButtonActive,
            item.isSubmitting && styles.followButtonDisabled,
          ]}
        >
          {item.isSubmitting ? (
            <ActivityIndicator
              color={isFollowing ? COLORS.muted : COLORS.white}
              size="small"
            />
          ) : (
            <Text
              style={[
                styles.followButtonText,
                isFollowing && styles.followButtonTextActive,
              ]}
            >
              {isFollowing
                ? t("follower_list_following")
                : t("follower_list_follow")}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export function FollowerListScreen({
  initialCount = 0,
  onBack,
  onOpenOwnProfile,
  onOpenViewedProfile,
  username,
}: FollowerListScreenProps) {
  const { t } = useAppLanguage();
  const trimmedUsername = username?.trim() ?? "";
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [followers, setFollowers] = useState<FollowerItem[]>([]);
  const [totalFollowerCount, setTotalFollowerCount] = useState(initialCount);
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

  const loadFollowers = useCallback(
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
        const result = await getFollowers({
          cursor: nextCursor,
          key: debouncedQuery || undefined,
          username: trimmedUsername || undefined,
        });

        setCursor(result.cursor ?? null);
        setFollowers((currentValue) =>
          append
            ? dedupeFollowers([...currentValue, ...result.followerList])
            : result.followerList,
        );

        if (!append && debouncedQuery) {
          setTotalFollowerCount(result.followerList.length);
        }
      } catch (error) {
        const message = getErrorMessage(error);

        if (append) {
          Alert.alert(t("follower_list_load_more_failed"), message);
        } else {
          setLoadError(message);
          setFollowers([]);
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
    void loadFollowers();
  }, [loadFollowers]);

  useEffect(() => {
    let isCancelled = false;

    const loadFollowerCount = async () => {
      try {
        const count = trimmedUsername
          ? await getFollowerCountByUsername(trimmedUsername)
          : await getFollowerCount();

        if (!isCancelled && !debouncedQuery) {
          setTotalFollowerCount(count);
        }
      } catch {
        if (!isCancelled && initialCount <= 0 && !debouncedQuery) {
          setTotalFollowerCount(0);
        }
      }
    };

    void loadFollowerCount();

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

    void loadFollowers({ append: true, nextCursor: cursor });
  };

  const handleToggleFollow = async (item: FollowerItem) => {
    const username = item.follower.username?.trim();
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

      setFollowers((currentValue) =>
        currentValue.map((entry) =>
          entry.follower.username?.trim() === username
            ? {
                ...entry,
                canFollow: canFollow ? false : true,
              }
            : entry,
        ),
      );
    } catch (error) {
      Alert.alert(
        canFollow
          ? t("follower_list_follow_failed")
          : t("follower_list_unfollow_failed"),
        getErrorMessage(error),
      );
    } finally {
      setPendingUsername(null);
    }
  };

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t("follower_list_title")}</Text>
        <Text style={styles.sectionMeta}>
          {t("follower_list_total", { count: totalFollowerCount })}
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
          placeholder={t("follower_list_search_placeholder")}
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
        {loadError ?? t("follower_list_empty")}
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
          {t("follower_list_title")}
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
          data={followers}
          keyExtractor={(item, index) =>
            `${item.follower.username?.trim() ?? "follower"}-${index}`
          }
          ListEmptyComponent={listEmpty}
          ListFooterComponent={footer}
          ListHeaderComponent={listHeader}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.6}
          renderItem={({ item, index }) => (
            <>
              <FollowerRow
                item={{
                  ...item,
                  isSubmitting: pendingUsername === item.follower.username?.trim(),
                  onOpenProfile: () => {
                    void handleOpenProfile(item.follower.username);
                  },
                  onToggleFollow: () => {
                    void handleToggleFollow(item);
                  },
                }}
              />
              {index < followers.length - 1 ? (
                <View style={styles.followerDivider} />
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
  followerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingTop: 8,
    paddingBottom: 9,
  },
  followerMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  followerDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  followerAvatar: {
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
  followerContent: {
    flex: 1,
    minWidth: 0,
  },
  userItemPressed: {
    opacity: 0.82,
  },
  followerName: {
    color: "#F1F5F9",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  followerSubtitle: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
  },
  followButton: {
    minWidth: 92,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  followButtonActive: {
    backgroundColor: "rgba(30,41,59,0.5)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  followButtonDisabled: {
    opacity: 0.6,
  },
  followButtonText: {
    color: COLORS.white,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "600",
  },
  followButtonTextActive: {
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
