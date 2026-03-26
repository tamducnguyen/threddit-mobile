import { Feather, Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { getErrorMessage } from "../api/auth";
import {
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  getUnreadNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type Notification as ApiNotificationItem,
} from "../api/notification";
import { getContentDetail } from "../api/content";
import {
  getCurrentProfile,
  getProfileByUsername,
  type SearchProfile,
} from "../api/profile";
import {
  BottomNav,
  NotificationHeaderPopover,
  NotificationItemPopover,
  type MoreOptionAnchor,
} from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS, TITLE_FONT } from "../theme";
import { buildArticle } from "../utils/content-feed";
import { formatRelativeTime } from "../utils/format-time";
import { mapMessageNotification } from "../utils/notification";

type NotificationScreenProps = {
  liveNotification?: ApiNotificationItem | null;
  liveNotificationKey?: number;
  onBack: () => void;
  onCreatePress?: () => void;
  onHomePress: () => void;
  onOpenDetailPost?: (
    article: ReturnType<typeof buildArticle>,
    commentId?: number | null,
  ) => void;
  onOpenOwnProfile?: () => void;
  onOpenViewedProfile?: (profile: SearchProfile) => void;
  onUnreadCountChange?: (count: number) => void;
  onProfilePress: () => void;
  onReelPress?: () => void;
  unreadNotificationCount?: number;
};

type NotificationDisplayItem = {
  message: string;
  actorAvatarUrl: string;
  commentId: number | null;
  contentId: number | null;
  actorDisplayName: string;
  id: number;
  isRead: boolean;
  actorUsername: string;
  type: string | null;
  timestampLabel: string;
  createdAt: string;
};

type NotificationSection = {
  id: "earlier" | "latest" | "today";
  items: NotificationDisplayItem[];
  title: string;
};

type NotificationListItem =
  | {
      id: string;
      kind: "section";
      title: string;
    }
  | ({
      kind: "notification";
    } & NotificationDisplayItem);

type ActiveMoreOption = {
  anchor: MoreOptionAnchor;
  itemId: number;
} | null;

type HeaderMoreOptionAnchor = MoreOptionAnchor | null;
type ListMode = "all" | "unread";

const SECTION_ORDER: NotificationSection["id"][] = [
  "latest",
  "today",
  "earlier",
];
function getInitials(value: string) {
  return value
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function isProfileNotificationType(type: string | null) {
  return (
    type === "friend_accepted" ||
    type === "friend_request" ||
    type === "follow"
  );
}

function isContentNotificationType(type: string | null) {
  return (
    type === "reaction_content" ||
    type === "following_content_creation" ||
    type === "friend_content_creation" ||
    type === "mention_in_content"
  );
}

function isCommentNotificationType(type: string | null) {
  return (
    type === "reaction_comment" ||
    type === "comment" ||
    type === "reply_comment" ||
    type === "mention_in_comment"
  );
}

function mapNotificationItem(
  item: ApiNotificationItem,
  t: ReturnType<typeof useAppLanguage>["t"],
): NotificationDisplayItem {
  const displayName =
    item.target.actorDisplayName || t("notification_actor_fallback");

  return {
    message: mapMessageNotification(item, t),
    actorAvatarUrl: item.target.actorAvatarUrl,
    commentId: "commentId" in item.target ? item.target.commentId : null,
    contentId: "contentId" in item.target ? item.target.contentId : null,
    actorDisplayName: item.target.actorDisplayName,
    id: item.id,
    isRead: item.isRead,
    actorUsername: item.target.actorUsername,
    type: item.type,
    timestampLabel: formatRelativeTime(item.createdAt, t),
    createdAt: item.createdAt,
  };
}

function getSectionId(createdAt: string): NotificationSection["id"] {
  const createdDate = new Date(createdAt);

  if (Number.isNaN(createdDate.getTime())) {
    return "earlier";
  }

  const now = new Date();
  const diffMs = now.getTime() - createdDate.getTime();
  const oneHour = 1000 * 60 * 60;

  if (diffMs < oneHour) {
    return "latest";
  }

  if (createdDate.toDateString() === now.toDateString()) {
    return "today";
  }

  return "earlier";
}

function buildSections(
  items: NotificationDisplayItem[],
  sectionLabelById: Record<NotificationSection["id"], string>,
) {
  const groupedItems: Record<
    NotificationSection["id"],
    NotificationDisplayItem[]
  > = {
    earlier: [],
    latest: [],
    today: [],
  };

  items.forEach((item) => {
    groupedItems[getSectionId(item.createdAt)].push(item);
  });

  return SECTION_ORDER.map((sectionId) => ({
    id: sectionId,
    items: groupedItems[sectionId],
    title: sectionLabelById[sectionId],
  })).filter((section) => section.items.length > 0);
}

function mergeNotificationItems(
  currentItems: NotificationDisplayItem[],
  nextItems: NotificationDisplayItem[],
) {
  const itemMap = new Map<number, NotificationDisplayItem>();

  currentItems.forEach((item) => {
    itemMap.set(item.id, item);
  });

  nextItems.forEach((item) => {
    itemMap.set(item.id, item);
  });

  return Array.from(itemMap.values()).sort(
    (leftItem, rightItem) =>
      new Date(rightItem.createdAt).getTime() -
      new Date(leftItem.createdAt).getTime(),
  );
}

function prependNotificationItem(
  currentItems: NotificationDisplayItem[],
  nextItem: NotificationDisplayItem,
) {
  return [nextItem, ...currentItems.filter((item) => item.id !== nextItem.id)];
}

function NotificationRow({
  item,
  onMorePress,
  onPress,
}: {
  item: NotificationDisplayItem;
  onMorePress: (id: number, anchor: MoreOptionAnchor) => void;
  onPress: (item: NotificationDisplayItem) => void;
}) {
  const moreButtonRef = useRef<View>(null);

  const handleMorePress = () => {
    moreButtonRef.current?.measureInWindow((x, y, width, height) => {
      onMorePress(item.id, { height, width, x, y });
    });
  };

  return (
    <View
      style={[
        styles.notificationRow,
        !item.isRead && styles.notificationRowUnread,
      ]}
    >
      <Pressable
        onPress={() => {
          onPress(item);
        }}
        style={({ pressed }) => [
          styles.notificationMainButton,
          pressed && styles.notificationMainButtonPressed,
        ]}
      >
        {item.actorAvatarUrl ? (
          <Image
            source={{ uri: item.actorAvatarUrl }}
            style={styles.notificationAvatar}
          />
        ) : (
          <View style={[styles.notificationAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarFallbackText}>
              {getInitials(item.actorAvatarUrl)}
            </Text>
          </View>
        )}

        <View style={styles.notificationContent}>
          <Text style={styles.notificationMessage}>
            <Text style={styles.notificationName}>
              {item.actorDisplayName}{" "}
            </Text>
            {item.message}
          </Text>
          <Text style={styles.notificationTime}>{item.timestampLabel}</Text>
        </View>
      </Pressable>

      <Pressable
        ref={moreButtonRef}
        hitSlop={8}
        onPress={handleMorePress}
        style={({ pressed }) => [
          styles.moreButton,
          pressed && styles.moreButtonPressed,
        ]}
      >
        <Ionicons color={COLORS.subtle} name="ellipsis-horizontal" size={16} />
      </Pressable>
    </View>
  );
}

export function NotificationScreen({
  liveNotification,
  liveNotificationKey = 0,
  onBack: _onBack,
  onCreatePress,
  onHomePress,
  onOpenDetailPost,
  onOpenOwnProfile,
  onOpenViewedProfile,
  onUnreadCountChange,
  onProfilePress,
  onReelPress,
  unreadNotificationCount = 0,
}: NotificationScreenProps) {
  const { t } = useAppLanguage();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const headerMoreButtonRef = useRef<View>(null);
  const cursorRef = useRef<string | null>(null);
  const unreadCursorRef = useRef<string | null>(null);
  const [allNotifications, setAllNotifications] = useState<
    NotificationDisplayItem[]
  >([]);
  const [unreadNotifications, setUnreadNotifications] = useState<
    NotificationDisplayItem[]
  >([]);
  const [activeMoreOption, setActiveMoreOption] =
    useState<ActiveMoreOption>(null);
  const [headerMoreAnchor, setHeaderMoreAnchor] =
    useState<HeaderMoreOptionAnchor>(null);
  const [listMode, setListMode] = useState<ListMode>("all");
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [isOpeningItem, setIsOpeningItem] = useState(false);

  const visibleNotifications =
    listMode === "unread" ? unreadNotifications : allNotifications;
  const sectionLabelById = useMemo<Record<NotificationSection["id"], string>>(
    () => ({
      earlier: t("notification_section_earlier"),
      latest: t("notification_section_latest"),
      today: t("notification_section_today"),
    }),
    [t],
  );
  const sections = useMemo(
    () => buildSections(visibleNotifications, sectionLabelById),
    [sectionLabelById, visibleNotifications],
  );
  const data = useMemo<NotificationListItem[]>(
    () =>
      sections.flatMap((section) => [
        {
          id: `section-${section.id}`,
          kind: "section" as const,
          title: section.title,
        },
        ...section.items.map((item) => ({
          ...item,
          kind: "notification" as const,
        })),
      ]),
    [sections],
  );

  const patchNotification = useCallback(
    (
      itemId: number,
      updater: (item: NotificationDisplayItem) => NotificationDisplayItem,
    ) => {
      setAllNotifications((items) =>
        items.map((item) => (item.id === itemId ? updater(item) : item)),
      );
      setUnreadNotifications((items) =>
        items
          .map((item) => (item.id === itemId ? updater(item) : item))
          .filter((item) => !item.isRead),
      );
    },
    [],
  );

  const removeNotificationFromState = useCallback((itemId: number) => {
    setAllNotifications((items) => items.filter((item) => item.id !== itemId));
    setUnreadNotifications((items) =>
      items.filter((item) => item.id !== itemId),
    );
  }, []);

  const loadNotifications = useCallback(
    async ({
      append = false,
      cursor = null,
      refreshing = false,
    }: {
      append?: boolean;
      cursor?: string | null;
      refreshing?: boolean;
    } = {}) => {
      try {
        if (append) {
          setIsLoadingMore(true);
        } else if (refreshing) {
          setIsRefreshing(true);
        } else {
          setIsLoading(true);
          setLoadError(null);
        }

        if (append) {
          const notificationsResult = await getNotifications(cursor);
          cursorRef.current = notificationsResult.cursor;
          setAllNotifications((items) =>
            mergeNotificationItems(
              items,
              notificationsResult.notifications.map((item) =>
                mapNotificationItem(item, t),
              ),
            ),
          );
          return;
        }

        const [allResult, unreadResult, unreadCountResult] = await Promise.all([
          getNotifications(),
          getUnreadNotifications(),
          getUnreadNotificationCount(),
        ]);

        cursorRef.current = allResult.cursor;
        unreadCursorRef.current = unreadResult.cursor;
        setAllNotifications(
          allResult.notifications.map((item) => mapNotificationItem(item, t)),
        );
        setUnreadNotifications(
          unreadResult.notifications.map((item) =>
            mapNotificationItem(item, t),
          ),
        );
        setUnreadCount(unreadCountResult);
      } catch (error) {
        if (append || refreshing) {
          Alert.alert(t("notification_load_failed"), getErrorMessage(error));
        } else {
          setLoadError(getErrorMessage(error));
        }
      } finally {
        if (append) {
          setIsLoadingMore(false);
        } else if (refreshing) {
          setIsRefreshing(false);
        } else {
          setIsLoading(false);
        }
      }
    },
    [t],
  );

  useEffect(() => {
    cursorRef.current = null;
    unreadCursorRef.current = null;
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    onUnreadCountChange?.(unreadCount);
  }, [onUnreadCountChange, unreadCount]);

  useEffect(() => {
    if (!liveNotification) {
      return;
    }

    const mappedNotification = mapNotificationItem(liveNotification, t);

    setAllNotifications((items) =>
      prependNotificationItem(items, mappedNotification),
    );

    if (mappedNotification.isRead) {
      return;
    }

    setUnreadNotifications((items) =>
      prependNotificationItem(items, mappedNotification),
    );
    setUnreadCount((count) => count + 1);
  }, [liveNotification, liveNotificationKey, t]);

  const closeMoreOptions = () => {
    setActiveMoreOption(null);
  };

  const closeHeaderMoreOptions = () => {
    setHeaderMoreAnchor(null);
  };

  const openHeaderMoreOptions = () => {
    headerMoreButtonRef.current?.measureInWindow((x, y, width, height) => {
      setHeaderMoreAnchor({ height, width, x, y });
    });
  };

  const handleMorePress = (itemId: number, anchor: MoreOptionAnchor) => {
    setActiveMoreOption({ anchor, itemId });
  };

  const markNotificationAsReadLocally = useCallback(
    (itemId: number) => {
      const targetNotification =
        allNotifications.find((item) => item.id === itemId) ?? null;

      if (!targetNotification || targetNotification.isRead) {
        return;
      }

      patchNotification(itemId, (item) => ({
        ...item,
        isRead: true,
      }));
      setUnreadCount((value) => Math.max(value - 1, 0));
    },
    [allNotifications, patchNotification],
  );

  const handleNotificationPress = useCallback(
    async (item: NotificationDisplayItem) => {
      if (isOpeningItem) {
        return;
      }

      setIsOpeningItem(true);

      try {
        if (!item.isRead) {
          markNotificationAsReadLocally(item.id);

          void markNotificationAsRead(item.id).catch(() => {
            // Keep optimistic state and let a later refresh reconcile.
          });
        }

        if (isProfileNotificationType(item.type)) {
          const trimmedProfileUsername = item.actorUsername.trim();

          if (!trimmedProfileUsername) {
            Alert.alert(
              t("profile_open_profile_failed"),
              t("notification_navigation_missing_profile"),
            );
            return;
          }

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
          return;
        }

        if (
          isContentNotificationType(item.type) ||
          isCommentNotificationType(item.type)
        ) {
          if (!item.contentId) {
            Alert.alert(
              t("notification_navigation_open_content"),
              t("notification_navigation_missing_content"),
            );
            return;
          }

          const contentDetail = await getContentDetail(item.contentId);
          const article = buildArticle(contentDetail, contentDetail.id);

          onOpenDetailPost?.(
            article,
            isCommentNotificationType(item.type) ? item.commentId : null,
          );
          return;
        }

        Alert.alert(
          t("notification_navigation_unsupported_title"),
          t("notification_navigation_unsupported_body"),
        );
      } catch (error) {
        Alert.alert(
          t("notification_navigation_open_failed"),
          getErrorMessage(error),
        );
      } finally {
        setIsOpeningItem(false);
      }
    },
    [
      isOpeningItem,
      markNotificationAsReadLocally,
      onOpenDetailPost,
      onOpenOwnProfile,
      onOpenViewedProfile,
      t,
    ],
  );

  const handleLoadMore = () => {
    if (isLoading || isRefreshing || isLoadingMore) {
      return;
    }

    if (listMode === "all") {
      if (!cursorRef.current) {
        return;
      }

      void loadNotifications({ append: true, cursor: cursorRef.current });
      return;
    }

    if (!unreadCursorRef.current) {
      return;
    }

    setIsLoadingMore(true);

    void getUnreadNotifications(unreadCursorRef.current)
      .then((result) => {
        unreadCursorRef.current = result.cursor;
        setUnreadNotifications((items) =>
          mergeNotificationItems(
            items,
            result.notifications.map((item) => mapNotificationItem(item, t)),
          ),
        );
      })
      .catch((error) => {
        Alert.alert(
          t("notification_load_unread_failed"),
          getErrorMessage(error),
        );
      })
      .finally(() => {
        setIsLoadingMore(false);
      });
  };

  const handleRefresh = () => {
    if (isLoading || isRefreshing || isLoadingMore) {
      return;
    }

    cursorRef.current = null;
    unreadCursorRef.current = null;
    void loadNotifications({ refreshing: allNotifications.length > 0 });
  };

  const handleMarkAsRead = async () => {
    if (!activeMoreOption || isMutating) {
      return;
    }

    const targetItem = allNotifications.find(
      (item) => item.id === activeMoreOption.itemId,
    );

    closeMoreOptions();

    if (!targetItem || targetItem.isRead) {
      return;
    }

    setIsMutating(true);

    try {
      await markNotificationAsRead(targetItem.id);
      patchNotification(targetItem.id, (item) => ({ ...item, isRead: true }));
      setUnreadCount((value) => Math.max(value - 1, 0));
    } catch (error) {
      Alert.alert(t("notification_update_failed"), getErrorMessage(error));
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteNotification = async () => {
    if (!activeMoreOption || isMutating) {
      return;
    }

    const targetItem = allNotifications.find(
      (item) => item.id === activeMoreOption.itemId,
    );

    closeMoreOptions();

    if (!targetItem) {
      return;
    }

    setIsMutating(true);

    try {
      await deleteNotification(targetItem.id);
      removeNotificationFromState(targetItem.id);

      if (!targetItem.isRead) {
        setUnreadCount((value) => Math.max(value - 1, 0));
      }
    } catch (error) {
      Alert.alert(t("notification_delete_failed"), getErrorMessage(error));
    } finally {
      setIsMutating(false);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (isMutating || unreadCount <= 0) {
      closeHeaderMoreOptions();
      return;
    }

    closeHeaderMoreOptions();
    setIsMutating(true);

    try {
      await markAllNotificationsAsRead();
      setAllNotifications((items) =>
        items.map((item) => ({
          ...item,
          isRead: true,
        })),
      );
      setUnreadNotifications([]);
      unreadCursorRef.current = null;
      setUnreadCount(0);
      setListMode("all");
    } catch (error) {
      Alert.alert(t("notification_mark_all_failed"), getErrorMessage(error));
    } finally {
      setIsMutating(false);
    }
  };

  const handleShowUnreadNotifications = async () => {
    if (isMutating) {
      return;
    }

    closeHeaderMoreOptions();

    if (listMode === "unread") {
      setListMode("all");
      return;
    }

    setIsMutating(true);

    try {
      const [unreadResult, unreadCountResult] = await Promise.all([
        getUnreadNotifications(),
        getUnreadNotificationCount(),
      ]);

      unreadCursorRef.current = unreadResult.cursor;
      setUnreadNotifications(
        unreadResult.notifications.map((item) => mapNotificationItem(item, t)),
      );
      setUnreadCount(unreadCountResult);
      setListMode("unread");
    } catch (error) {
      Alert.alert(t("notification_load_unread_failed"), getErrorMessage(error));
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteAllNotifications = async () => {
    if (isMutating || allNotifications.length === 0) {
      closeHeaderMoreOptions();
      return;
    }

    closeHeaderMoreOptions();
    setIsMutating(true);

    try {
      await Promise.all(
        allNotifications.map((item) => deleteNotification(item.id)),
      );
      setAllNotifications([]);
      setUnreadNotifications([]);
      cursorRef.current = null;
      unreadCursorRef.current = null;
      setUnreadCount(0);
      setListMode("all");
    } catch (error) {
      Alert.alert(t("notification_delete_all_failed"), getErrorMessage(error));
    } finally {
      setIsMutating(false);
    }
  };

  const getPopoverStyle = () => {
    if (!activeMoreOption) {
      return styles.moreOptionPopover;
    }

    const popoverWidth = 190;
    const popoverHeight = 90;
    const edgePadding = 12;
    const verticalOffset = 8;
    const left = Math.min(
      Math.max(
        activeMoreOption.anchor.x +
          activeMoreOption.anchor.width -
          popoverWidth,
        edgePadding,
      ),
      windowWidth - popoverWidth - edgePadding,
    );
    const preferredTop =
      activeMoreOption.anchor.y +
      activeMoreOption.anchor.height +
      verticalOffset;
    const top =
      preferredTop + popoverHeight <= windowHeight - edgePadding
        ? preferredTop
        : Math.max(
            activeMoreOption.anchor.y - popoverHeight - verticalOffset,
            edgePadding,
          );

    return [styles.moreOptionPopover, { left, top }];
  };

  const getHeaderPopoverStyle = () => {
    if (!headerMoreAnchor) {
      return styles.headerMoreOptionPopover;
    }

    const popoverWidth = 232;
    const popoverHeight = 136;
    const edgePadding = 12;
    const verticalOffset = 8;
    const left = Math.min(
      Math.max(
        headerMoreAnchor.x + headerMoreAnchor.width - popoverWidth,
        edgePadding,
      ),
      windowWidth - popoverWidth - edgePadding,
    );
    const preferredTop =
      headerMoreAnchor.y + headerMoreAnchor.height + verticalOffset;
    const top =
      preferredTop + popoverHeight <= windowHeight - edgePadding
        ? preferredTop
        : Math.max(
            headerMoreAnchor.y - popoverHeight - verticalOffset,
            edgePadding,
          );

    return [styles.headerMoreOptionPopover, { left, top }];
  };

  const headerTitle =
    listMode === "unread"
      ? t("notification_header_unread")
      : t("notification_title");
  const emptyLabel =
    listMode === "unread"
      ? t("notification_empty_unread")
      : t("notification_empty");
  const activeNotification = activeMoreOption
    ? (allNotifications.find((item) => item.id === activeMoreOption.itemId) ??
      null)
    : null;
  const listFooter = isLoadingMore ? (
    <View style={styles.footerLoading}>
      <ActivityIndicator color={COLORS.primary} size="small" />
    </View>
  ) : null;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerLeadingSpacer} />
        <Text numberOfLines={1} style={styles.headerTitle}>
          {headerTitle}
        </Text>
        <Pressable
          ref={headerMoreButtonRef}
          hitSlop={8}
          onPress={openHeaderMoreOptions}
          style={({ pressed }) => [
            styles.headerActionButton,
            pressed && styles.headerActionButtonPressed,
          ]}
        >
          <Feather color={COLORS.white} name="sliders" size={18} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      ) : loadError ? (
        <View style={styles.stateContainer}>
          <Text style={styles.stateText}>{loadError}</Text>
          <Pressable
            onPress={() => void loadNotifications()}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonLabel}>{t("common_retry")}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          bounces={false}
          contentContainerStyle={[
            styles.listContent,
            data.length === 0 && styles.emptyListContent,
          ]}
          data={data}
          keyExtractor={(item) => `${item.id}`}
          ListEmptyComponent={
            <View style={styles.stateContainer}>
              <Text style={styles.stateText}>{emptyLabel}</Text>
            </View>
          }
          ListFooterComponent={listFooter}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          onRefresh={handleRefresh}
          refreshing={isRefreshing}
          renderItem={({ item }) =>
            item.kind === "section" ? (
              <View style={styles.sectionRow}>
                <Text style={styles.sectionLabel}>{item.title}</Text>
              </View>
            ) : (
              <NotificationRow
                item={item}
                onMorePress={handleMorePress}
                onPress={(nextItem) => {
                  void handleNotificationPress(nextItem);
                }}
              />
            )
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      <BottomNav
        active="notification"
        onCreatePress={onCreatePress}
        onHomePress={onHomePress}
        onNotificationPress={() => undefined}
        onProfilePress={onProfilePress}
        onReelPress={onReelPress}
        unreadNotificationCount={unreadNotificationCount}
      />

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
            <NotificationItemPopover
              isRead={activeNotification?.isRead}
              onDeletePress={() => {
                void handleDeleteNotification();
              }}
              onMarkAsReadPress={() => {
                void handleMarkAsRead();
              }}
              style={getPopoverStyle()}
            />
          ) : null}
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={closeHeaderMoreOptions}
        transparent
        visible={Boolean(headerMoreAnchor)}
      >
        <View style={styles.moreOptionOverlay}>
          <Pressable
            onPress={closeHeaderMoreOptions}
            style={styles.moreOptionBackdrop}
          />
          {headerMoreAnchor ? (
            <NotificationHeaderPopover
              isUnreadMode={listMode === "unread"}
              onDeleteAllPress={() => {
                void handleDeleteAllNotifications();
              }}
              onMarkAllAsReadPress={() => {
                void handleMarkAllAsRead();
              }}
              onShowUnreadPress={() => {
                void handleShowUnreadNotifications();
              }}
              style={getHeaderPopoverStyle()}
            />
          ) : null}
        </View>
      </Modal>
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
    justifyContent: "space-between",
    paddingTop: 10,
    paddingRight: 16,
    paddingBottom: 10,
    paddingLeft: 16,
    backgroundColor: "rgba(11, 18, 30, 0.9)",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: COLORS.white,
    fontSize: 30,
    letterSpacing: 0.75,
    fontFamily: TITLE_FONT,
  },
  headerLeadingSpacer: {
    width: 40,
    height: 40,
  },
  headerActionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerActionButtonPressed: {
    opacity: 0.72,
  },
  listContent: {
    paddingBottom: 128,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  sectionRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "rgba(10, 15, 24, 0.5)",
  },
  sectionLabel: {
    color: COLORS.subtle,
    fontSize: 11,
    lineHeight: 16.5,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  notificationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 16,
    paddingRight: 16,
    paddingBottom: 17,
    paddingLeft: 19,
    borderBottomWidth: 1,
    borderBottomColor: "#2D3748",
    borderLeftWidth: 3,
    borderLeftColor: "#2D3748",
    backgroundColor: COLORS.screenAlt,
  },
  notificationRowUnread: {
    borderLeftColor: COLORS.primary,
    backgroundColor: "rgba(59, 130, 246, 0.05)",
    shadowColor: COLORS.primary,
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  notificationMainButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  notificationMainButtonPressed: {
    opacity: 0.78,
  },
  notificationAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2D3748",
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
  notificationContent: {
    flex: 1,
    paddingLeft: 12,
    paddingRight: 12,
    gap: 4,
  },
  notificationMessage: {
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 19.25,
  },
  notificationName: {
    color: COLORS.primary,
    fontWeight: "700",
  },
  notificationTime: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16.5,
  },
  moreButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  moreButtonPressed: {
    opacity: 0.72,
  },
  stateContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingBottom: 88,
  },
  stateText: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  footerLoading: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
  },
  retryButton: {
    marginTop: 14,
    minWidth: 112,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryButtonLabel: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  moreOptionOverlay: {
    flex: 1,
  },
  moreOptionBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  moreOptionPopover: {
    position: "absolute",
  },
  headerMoreOptionPopover: {
    position: "absolute",
  },
});
