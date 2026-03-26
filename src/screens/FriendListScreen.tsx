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
  acceptFriendRequest,
  getFriendCount,
  getFriendCountByUsername,
  revokeFriendRequest,
  searchFriends,
  sendFriendRequest,
  unfriend,
  type SearchFriendsResult,
} from "../api/friendship";
import {
  getCurrentProfile,
  getProfileByUsername,
  type SearchProfile,
} from "../api/profile";
import { BackButton } from "../components";
import { useAppLanguage, type TranslationKey } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

type FriendListScreenProps = {
  initialCount?: number;
  onBack: () => void;
  onOpenOwnProfile?: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
  username?: string;
};

type FriendItem = SearchFriendsResult["friendList"][number];

type FriendshipStatus = "accepted" | "pending_received" | "pending_sent" | null;

type FriendshipActionConfig = {
  labelKey: TranslationKey;
  tone: "neutral" | "primary";
};

function normalizeFriendshipStatus(
  value: FriendItem["friendshipStatus"],
): FriendshipStatus {
  switch (value) {
    case "accepted":
    case "pending_received":
    case "pending_sent":
      return value;
    default:
      return null;
  }
}

function getFriendshipActionConfig(
  status: FriendshipStatus,
): FriendshipActionConfig {
  switch (status) {
    case "accepted":
      return {
        labelKey: "profile_friendship_accepted",
        tone: "neutral",
      };
    case "pending_received":
      return {
        labelKey: "profile_friendship_pending_received",
        tone: "neutral",
      };
    case "pending_sent":
      return {
        labelKey: "profile_friendship_pending_sent",
        tone: "neutral",
      };
    default:
      return {
        labelKey: "profile_friendship_none",
        tone: "primary",
      };
  }
}

function getFriendUsername(item: FriendItem) {
  return typeof item.username === "string" ? item.username.trim() : "";
}

function getFriendAvatarUrl(item: FriendItem) {
  return typeof item.avatarUrl === "string" ? item.avatarUrl.trim() : "";
}

function getFriendDisplayName(item: FriendItem) {
  const displayName =
    typeof item.displayName === "string" && item.displayName.trim()
      ? item.displayName.trim()
      : "";

  return displayName || getFriendUsername(item) || "Ng??i d?ng";
}

function getFriendItemKey(item: FriendItem, index?: number) {
  if (
    typeof item.friendshipId === "number" &&
    Number.isFinite(item.friendshipId)
  ) {
    return `friendship-${item.friendshipId}`;
  }

  const username = getFriendUsername(item);

  if (username) {
    return `friend-${username}`;
  }

  const displayName = getFriendDisplayName(item);

  if (displayName) {
    return `friend-${displayName}-${index ?? 0}`;
  }

  return `friend-${index ?? 0}`;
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

function dedupeFriends(items: FriendItem[]) {
  const seenKeys = new Set<string>();

  return items.filter((item, index) => {
    const key = getFriendItemKey(item, index);

    if (seenKeys.has(key)) {
      return false;
    }

    seenKeys.add(key);
    return true;
  });
}

function FriendRow({
  isActionDisabled,
  isSubmitting,
  item,
  onOpenProfile,
  onActionPress,
}: {
  isActionDisabled: boolean;
  isSubmitting: boolean;
  item: FriendItem;
  onOpenProfile: () => void;
  onActionPress: () => void;
}) {
  const { t } = useAppLanguage();
  const displayName = getFriendDisplayName(item);
  const subtitle = getFriendUsername(item);
  const avatarUrl = getFriendAvatarUrl(item);
  const friendshipStatus = normalizeFriendshipStatus(item.friendshipStatus);
  const actionConfig = getFriendshipActionConfig(friendshipStatus);
  const shouldRenderActionButton =
    typeof item.friendshipStatus !== "undefined";

  return (
    <View style={styles.friendRow}>
      <Pressable
        onPress={onOpenProfile}
        style={({ pressed }) => [
          styles.friendMain,
          pressed && styles.userItemPressed,
        ]}
      >
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.friendAvatar} />
        ) : (
          <View style={[styles.friendAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarFallbackText}>
              {getInitials(displayName)}
            </Text>
          </View>
        )}

        <View style={styles.friendContent}>
          <Text numberOfLines={1} style={styles.friendName}>
            {displayName}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.friendSubtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {shouldRenderActionButton ? (
        <Pressable
          disabled={isSubmitting || isActionDisabled}
          onPress={onActionPress}
          style={({ pressed }) => [
            styles.actionButton,
            actionConfig.tone === "primary" && styles.actionButtonPrimary,
            pressed && styles.actionButtonPressed,
            (isSubmitting || isActionDisabled) && styles.actionButtonDisabled,
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator
              color={
                actionConfig.tone === "primary" ? COLORS.white : COLORS.muted
              }
              size="small"
            />
          ) : (
            <Text
              style={[
                styles.actionButtonText,
                actionConfig.tone === "primary" &&
                  styles.actionButtonTextPrimary,
              ]}
            >
              {t(actionConfig.labelKey)}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export function FriendListScreen({
  initialCount = 0,
  onBack,
  onOpenOwnProfile,
  onOpenViewedProfile,
  username,
}: FriendListScreenProps) {
  const { t } = useAppLanguage();
  const trimmedUsername = username?.trim() ?? "";
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [totalFriendCount, setTotalFriendCount] = useState(initialCount);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 400);

    return () => {
      clearTimeout(timeout);
    };
  }, [searchQuery]);

  const loadFriends = useCallback(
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
        const result = await searchFriends({
          cursor: nextCursor,
          key: debouncedQuery || undefined,
          username: trimmedUsername || undefined,
        });

        setCursor(result.cursor);
        setFriends((currentValue) =>
          append
            ? dedupeFriends([...currentValue, ...result.friendList])
            : result.friendList,
        );

        if (!append && !debouncedQuery && initialCount <= 0) {
          setTotalFriendCount(result.friendList.length);
        }
      } catch (error) {
        const message = getErrorMessage(error);

        if (append) {
          Alert.alert(t("friend_list_load_more_failed"), message);
        } else {
          setLoadError(message);
          setFriends([]);
        }
      } finally {
        if (append) {
          setIsLoadingMore(false);
        } else {
          setIsLoading(false);
        }
      }
    },
    [debouncedQuery, initialCount, t, trimmedUsername],
  );

  useEffect(() => {
    setCursor(null);
    void loadFriends();
  }, [loadFriends]);

  useEffect(() => {
    let isCancelled = false;

    const loadFriendCount = async () => {
      try {
        const count = trimmedUsername
          ? await getFriendCountByUsername(trimmedUsername)
          : await getFriendCount();

        if (!isCancelled) {
          setTotalFriendCount(count);
        }
      } catch {
        if (!isCancelled && initialCount <= 0) {
          setTotalFriendCount(0);
        }
      }
    };

    void loadFriendCount();

    return () => {
      isCancelled = true;
    };
  }, [initialCount, trimmedUsername]);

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

    void loadFriends({ append: true, nextCursor: cursor });
  };

  const handleFriendshipAction = async (item: FriendItem) => {
    const usernameValue = getFriendUsername(item);
    const previousStatus = normalizeFriendshipStatus(item.friendshipStatus);
    const actionKey = getFriendItemKey(item);
    const nextStatus: FriendshipStatus =
      previousStatus === "accepted"
        ? null
        : previousStatus === "pending_received"
          ? "accepted"
          : previousStatus === "pending_sent"
            ? null
            : "pending_sent";
    const friendCountDelta =
      previousStatus === "accepted"
        ? -1
        : previousStatus === "pending_received"
          ? 1
          : 0;

    if (!usernameValue || pendingActionKey) {
      return;
    }

    setPendingActionKey(actionKey);
    setFriends((currentValue) =>
      currentValue.map((entry) =>
        getFriendItemKey(entry) === actionKey
          ? {
              ...entry,
              friendshipStatus: nextStatus,
            }
          : entry,
      ),
    );

    if (friendCountDelta !== 0) {
      setTotalFriendCount((currentValue) =>
        Math.max(currentValue + friendCountDelta, 0),
      );
    }

    try {
      switch (previousStatus) {
        case "accepted":
          await unfriend(usernameValue);
          break;
        case "pending_received":
          await acceptFriendRequest(usernameValue);
          break;
        case "pending_sent":
          await revokeFriendRequest(usernameValue);
          break;
        default:
          await sendFriendRequest(usernameValue);
          break;
      }
    } catch (error) {
      setFriends((currentValue) =>
        currentValue.map((entry) =>
          getFriendItemKey(entry) === actionKey
            ? {
                ...entry,
                friendshipStatus: previousStatus,
              }
            : entry,
        ),
      );

      if (friendCountDelta !== 0) {
        setTotalFriendCount((currentValue) =>
          Math.max(currentValue - friendCountDelta, 0),
        );
      }

      Alert.alert(t("friend_list_update_failed"), getErrorMessage(error));
    } finally {
      setPendingActionKey(null);
    }
  };

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t("friend_list_title")}</Text>
        <Text style={styles.sectionMeta}>
          {t("friend_list_total", { count: totalFriendCount })}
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
          placeholder={t("friend_list_search_placeholder")}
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
        {loadError ?? t("friend_list_empty")}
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
          {t("friend_list_title")}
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
          data={friends}
          keyExtractor={(item, index) => getFriendItemKey(item, index)}
          ListEmptyComponent={listEmpty}
          ListFooterComponent={footer}
          ListHeaderComponent={listHeader}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.6}
          renderItem={({ item, index }) => (
            <>
              <FriendRow
                isActionDisabled={false}
                isSubmitting={pendingActionKey === getFriendItemKey(item)}
                item={item}
                onOpenProfile={() => {
                  void handleOpenProfile(getFriendUsername(item));
                }}
                onActionPress={() => {
                  void handleFriendshipAction(item);
                }}
              />
              {index < friends.length - 1 ? (
                <View style={styles.friendDivider} />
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
  friendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingTop: 8,
    paddingBottom: 9,
  },
  friendMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  friendDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  friendAvatar: {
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
  friendContent: {
    flex: 1,
    minWidth: 0,
  },
  userItemPressed: {
    opacity: 0.82,
  },
  friendName: {
    color: "#F1F5F9",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  friendSubtitle: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
  },
  actionButton: {
    minWidth: 92,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(30,41,59,0.5)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionButtonPrimary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  actionButtonPressed: {
    opacity: 0.82,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "600",
  },
  actionButtonTextPrimary: {
    color: COLORS.white,
  },
  unfriendButton: {
    minWidth: 92,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(30,41,59,0.5)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  unfriendButtonPrimary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  unfriendButtonPressed: {
    opacity: 0.82,
  },
  unfriendButtonText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "600",
  },
  unfriendButtonTextPrimary: {
    color: COLORS.white,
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
