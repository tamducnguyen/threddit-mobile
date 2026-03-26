import { useCallback, useEffect, useRef, useState } from "react";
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
  getReceivedFriendRequestCount,
  getReceivedFriendRequests,
  rejectFriendRequest,
  type ReceivedFriendRequestsResult,
} from "../api/friendship";
import {
  getCurrentProfile,
  getProfileByUsername,
  type SearchProfile,
} from "../api/profile";
import { BackButton } from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";

type FriendRequestsScreenProps = {
  onBack: () => void;
  onOpenOwnProfile?: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
};

type ReceivedRequestItem =
  ReceivedFriendRequestsResult["receivedFriendRequestList"][number];

function getInitials(value: string) {
  return value
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function dedupeRequests(items: ReceivedRequestItem[]) {
  const seenIds = new Set<number>();

  return items.filter((item) => {
    if (seenIds.has(item.friendshipId)) {
      return false;
    }

    seenIds.add(item.friendshipId);
    return true;
  });
}

function RequestCard({
  isAccepting,
  isRejecting,
  item,
  onAccept,
  onOpenProfile,
  onReject,
  acceptLabel,
  deleteLabel,
}: {
  acceptLabel: string;
  deleteLabel: string;
  isAccepting: boolean;
  isRejecting: boolean;
  item: ReceivedRequestItem;
  onAccept: () => void;
  onOpenProfile: () => void;
  onReject: () => void;
}) {
  const displayName =
    item.requester.displayName.trim() || item.requester.username.trim();
  const subtitle = item.requester.username ? item.requester.username : "";

  return (
    <View style={styles.requestCard}>
      <Pressable
        onPress={onOpenProfile}
        style={({ pressed }) => [
          styles.requestMain,
          pressed && styles.userItemPressed,
        ]}
      >
        {item.requester.avatarUrl ? (
          <Image
            source={{ uri: item.requester.avatarUrl }}
            style={styles.requestAvatar}
          />
        ) : (
          <View style={[styles.requestAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarFallbackText}>{getInitials(displayName)}</Text>
          </View>
        )}

        <View style={styles.requestContent}>
          <Text numberOfLines={1} style={styles.requestName}>
            {displayName}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.requestSubtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </Pressable>

      <View style={styles.requestActions}>
        <Pressable
          disabled={isAccepting || isRejecting}
          onPress={onAccept}
          style={({ pressed }) => [
            styles.acceptButton,
            pressed && styles.acceptButtonPressed,
          ]}
        >
          {isAccepting ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <Text style={styles.acceptButtonText}>{acceptLabel}</Text>
          )}
        </Pressable>

        <Pressable
          disabled={isAccepting || isRejecting}
          onPress={onReject}
          style={({ pressed }) => [
            styles.rejectButton,
            pressed && styles.rejectButtonPressed,
          ]}
        >
          {isRejecting ? (
            <ActivityIndicator color={COLORS.muted} size="small" />
          ) : (
            <Text style={styles.rejectButtonText}>{deleteLabel}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

export function FriendRequestsScreen({
  onBack,
  onOpenOwnProfile,
  onOpenViewedProfile,
}: FriendRequestsScreenProps) {
  const { t } = useAppLanguage();
  const isMountedRef = useRef(true);
  const cursorRef = useRef<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [requests, setRequests] = useState<ReceivedRequestItem[]>([]);
  const [requestCount, setRequestCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingAcceptId, setPendingAcceptId] = useState<number | null>(null);
  const [pendingRejectId, setPendingRejectId] = useState<number | null>(null);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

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

        const nextViewedProfile = await getProfileByUsername(trimmedProfileUsername);
        onOpenViewedProfile?.(nextViewedProfile);
      } catch (error) {
        Alert.alert(t("profile_open_profile_failed"), getErrorMessage(error));
      }
    },
    [onOpenOwnProfile, onOpenViewedProfile, t],
  );

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 400);

    return () => {
      clearTimeout(timeout);
    };
  }, [searchQuery]);

  const loadRequests = useCallback(
    async ({
      append = false,
      cursor,
    }: {
      append?: boolean;
      cursor?: string | null;
    } = {}) => {
      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setLoadError(null);
      }

      try {
        const result = await getReceivedFriendRequests({
          cursor,
          key: debouncedQuery || undefined,
        });

        if (!isMountedRef.current) {
          return;
        }

        cursorRef.current = result.cursor;
        setRequests((currentValue) =>
          append
            ? dedupeRequests([
                ...currentValue,
                ...result.receivedFriendRequestList,
              ])
            : result.receivedFriendRequestList,
        );
      } catch (error) {
        if (!isMountedRef.current) {
          return;
        }

        const message = getErrorMessage(error);

        if (append) {
          Alert.alert(t("friend_requests_load_more_failed"), message);
        } else {
          setLoadError(message);
          setRequests([]);
        }
      } finally {
        if (!isMountedRef.current) {
          return;
        }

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
    cursorRef.current = null;
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    let isCancelled = false;

    const loadRequestCount = async () => {
      try {
        const count = await getReceivedFriendRequestCount();

        if (!isCancelled && isMountedRef.current) {
          setRequestCount(count);
        }
      } catch {
        if (!isCancelled && isMountedRef.current) {
          setRequestCount(0);
        }
      }
    };

    void loadRequestCount();

    return () => {
      isCancelled = true;
    };
  }, []);

  const handleLoadMore = () => {
    if (!cursorRef.current || isLoading || isLoadingMore) {
      return;
    }

    void loadRequests({ append: true, cursor: cursorRef.current });
  };

  const handleAccept = async (item: ReceivedRequestItem) => {
    if (pendingAcceptId || pendingRejectId) {
      return;
    }

    setPendingAcceptId(item.friendshipId);

    try {
      await acceptFriendRequest(item.requester.username);

      if (!isMountedRef.current) {
        return;
      }

      setRequests((currentValue) =>
        currentValue.filter((entry) => entry.friendshipId !== item.friendshipId),
      );
      setRequestCount((currentValue) => Math.max(currentValue - 1, 0));
    } catch (error) {
      Alert.alert(t("friend_requests_accept_failed"), getErrorMessage(error));
    } finally {
      if (isMountedRef.current) {
        setPendingAcceptId(null);
      }
    }
  };

  const handleReject = async (item: ReceivedRequestItem) => {
    if (pendingAcceptId || pendingRejectId) {
      return;
    }

    setPendingRejectId(item.friendshipId);

    try {
      await rejectFriendRequest(item.requester.username);

      if (!isMountedRef.current) {
        return;
      }

      setRequests((currentValue) =>
        currentValue.filter((entry) => entry.friendshipId !== item.friendshipId),
      );
      setRequestCount((currentValue) => Math.max(currentValue - 1, 0));
    } catch (error) {
      Alert.alert(t("friend_requests_delete_failed"), getErrorMessage(error));
    } finally {
      if (isMountedRef.current) {
        setPendingRejectId(null);
      }
    }
  };

  const requestCountLabel = t("friend_requests_total", {
    count: requestCount,
  });

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t("friend_requests_title")}</Text>
        <Text style={styles.sectionMeta}>{requestCountLabel}</Text>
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
          placeholder={t("friend_requests_search_placeholder")}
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
        {loadError ?? t("friend_requests_empty")}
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
          {t("friend_requests_title")}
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
          data={requests}
          keyExtractor={(item) => `${item.friendshipId}`}
          ListEmptyComponent={listEmpty}
          ListFooterComponent={footer}
          ListHeaderComponent={listHeader}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.6}
          renderItem={({ item }) => (
            <RequestCard
              isAccepting={pendingAcceptId === item.friendshipId}
              acceptLabel={t("friend_requests_accept")}
              deleteLabel={t("friend_requests_delete")}
              isRejecting={pendingRejectId === item.friendshipId}
              item={item}
              onAccept={() => {
                void handleAccept(item);
              }}
              onOpenProfile={() => {
                void handleOpenProfile(item.requester.username);
              }}
              onReject={() => {
                void handleReject(item);
              }}
            />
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
  requestCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 16,
    backgroundColor: "#161E2C",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 16,
  },
  requestMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  requestAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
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
  requestContent: {
    flex: 1,
    minWidth: 0,
  },
  userItemPressed: {
    opacity: 0.82,
  },
  requestName: {
    color: "#F1F5F9",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  requestSubtitle: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  requestActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  acceptButton: {
    minWidth: 78,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 6,
  },
  acceptButtonPressed: {
    opacity: 0.85,
  },
  acceptButtonText: {
    color: COLORS.white,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
  },
  rejectButton: {
    minWidth: 58,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E293B",
  },
  rejectButtonPressed: {
    opacity: 0.82,
  },
  rejectButtonText: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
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
