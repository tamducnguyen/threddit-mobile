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
  getBlockedUserCount,
  getBlockedUsers,
  unblockUser,
  type BlockedUserItem,
} from "../api/block";
import { BackButton } from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

type BlockedUsersScreenProps = {
  onBack: () => void;
};

function getInitials(value: string) {
  return value
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function dedupeBlockedUsers(items: BlockedUserItem[]) {
  const seenUsernames = new Set<string>();

  return items.filter((item) => {
    const username = item.blockedUser.username?.trim().toLowerCase() ?? "";

    if (!username || seenUsernames.has(username)) {
      return false;
    }

    seenUsernames.add(username);
    return true;
  });
}

function BlockedUserRow({
  isSubmitting,
  item,
  onUnblock,
}: {
  isSubmitting: boolean;
  item: BlockedUserItem;
  onUnblock: () => void;
}) {
  const { t } = useAppLanguage();
  const username = item.blockedUser.username?.trim() ?? "";
  const displayName = item.blockedUser.displayName?.trim() || username;
  const avatarUrl = item.blockedUser.avatarUrl?.trim() ?? "";

  return (
    <View style={styles.blockedUserRow}>
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.blockedUserAvatar} />
      ) : (
        <View style={[styles.blockedUserAvatar, styles.avatarFallback]}>
          <Text style={styles.avatarFallbackText}>{getInitials(displayName)}</Text>
        </View>
      )}

      <View style={styles.blockedUserContent}>
        <Text numberOfLines={1} style={styles.blockedUserName}>
          {displayName}
        </Text>
        {username ? (
          <Text numberOfLines={1} style={styles.blockedUserSubtitle}>
            {username}
          </Text>
        ) : null}
      </View>

      <Pressable
        disabled={isSubmitting}
        onPress={onUnblock}
        style={({ pressed }) => [
          styles.unblockButton,
          pressed && styles.unblockButtonPressed,
        ]}
      >
        {isSubmitting ? (
          <ActivityIndicator color={COLORS.muted} size="small" />
        ) : (
          <Text style={styles.unblockButtonText}>
            {t("blocked_users_unblock")}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export function BlockedUsersScreen({ onBack }: BlockedUsersScreenProps) {
  const { t } = useAppLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);
  const [totalBlockedCount, setTotalBlockedCount] = useState(0);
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

  const loadBlockedUsers = useCallback(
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
        const result = await getBlockedUsers({
          cursor: nextCursor,
          key: debouncedQuery || undefined,
        });

        setCursor(result.cursor ?? null);
        setBlockedUsers((currentValue) =>
          append
            ? dedupeBlockedUsers([...currentValue, ...result.blockedUserList])
            : result.blockedUserList,
        );

        if (!append && debouncedQuery) {
          setTotalBlockedCount(result.blockedUserList.length);
        }
      } catch (error) {
        const message = getErrorMessage(error);

        if (append) {
          Alert.alert(t("blocked_users_load_more_failed"), message);
        } else {
          setLoadError(message);
          setBlockedUsers([]);
        }
      } finally {
        if (append) {
          setIsLoadingMore(false);
        } else {
          setIsLoading(false);
        }
      }
    },
    [debouncedQuery, t],
  );

  useEffect(() => {
    setCursor(null);
    void loadBlockedUsers();
  }, [loadBlockedUsers]);

  useEffect(() => {
    let isCancelled = false;

    const loadBlockedCount = async () => {
      try {
        const count = await getBlockedUserCount();

        if (!isCancelled && !debouncedQuery) {
          setTotalBlockedCount(count);
        }
      } catch {
        if (!isCancelled && !debouncedQuery) {
          setTotalBlockedCount(0);
        }
      }
    };

    void loadBlockedCount();

    return () => {
      isCancelled = true;
    };
  }, [debouncedQuery]);

  const handleLoadMore = () => {
    if (!cursor || isLoading || isLoadingMore) {
      return;
    }

    void loadBlockedUsers({ append: true, nextCursor: cursor });
  };

  const handleUnblock = async (item: BlockedUserItem) => {
    const username = item.blockedUser.username?.trim();

    if (!username || pendingUsername) {
      return;
    }

    setPendingUsername(username);

    try {
      await unblockUser(username);

      setBlockedUsers((currentValue) =>
        currentValue.filter(
          (entry) => entry.blockedUser.username?.trim() !== username,
        ),
      );
      setTotalBlockedCount((currentValue) => Math.max(currentValue - 1, 0));
    } catch (error) {
      Alert.alert(t("blocked_users_unblock_failed"), getErrorMessage(error));
    } finally {
      setPendingUsername(null);
    }
  };

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t("blocked_users_title")}</Text>
        <Text style={styles.sectionMeta}>
          {t("blocked_users_total", { count: totalBlockedCount })}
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
          placeholder={t("blocked_users_search_placeholder")}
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
        {loadError ?? t("blocked_users_empty")}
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
          {t("blocked_users_title")}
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
          data={blockedUsers}
          keyExtractor={(item, index) =>
            `${item.blockedUser.username?.trim() ?? "blocked"}-${index}`
          }
          ListEmptyComponent={listEmpty}
          ListFooterComponent={footer}
          ListHeaderComponent={listHeader}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.6}
          renderItem={({ item, index }) => (
            <>
              <BlockedUserRow
                isSubmitting={pendingUsername === item.blockedUser.username?.trim()}
                item={item}
                onUnblock={() => {
                  void handleUnblock(item);
                }}
              />
              {index < blockedUsers.length - 1 ? (
                <View style={styles.blockedUserDivider} />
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
  blockedUserRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingTop: 8,
    paddingBottom: 9,
  },
  blockedUserDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  blockedUserAvatar: {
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
  blockedUserContent: {
    flex: 1,
    minWidth: 0,
  },
  blockedUserName: {
    color: "#F1F5F9",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  blockedUserSubtitle: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
  },
  unblockButton: {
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
  unblockButtonPressed: {
    opacity: 0.82,
  },
  unblockButtonText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "600",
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
