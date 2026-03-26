import { Ionicons } from "@expo/vector-icons";
import { ResizeMode, Video } from "expo-av";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  type GestureResponderEvent,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  type LayoutRectangle,
  Modal,
  Platform,
  Pressable,
  StatusBar as NativeStatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import AngryIcon from "../../assets/icons/angry-icon.svg";
import HahaIcon from "../../assets/icons/haha-icon.svg";
import LoveIcon from "../../assets/icons/love-icon.svg";
import SadIcon from "../../assets/icons/sad-icon.svg";
import ThumbsUpDefaultIcon from "../../assets/icons/thumbs-up-default-icon.svg";
import ThumbsUpIcon from "../../assets/icons/thumbs-up-icon.svg";
import WowIcon from "../../assets/icons/wow-icon.svg";
import { blockUser } from "../api/block";
import { createComment } from "../api/comment";
import {
  createContentReaction,
  deleteContent,
  deleteContentReaction,
  getReelItems,
  saveContent,
  unsaveContent,
  unshareContent,
  updateContentReaction,
  type ContentItem,
} from "../api/content";
import {
  type ArticleCardProps,
  BackButton,
  CommentComposer,
  CommentFlatList,
  MoreOptionPopover,
  REACTION_OPTIONS,
  ReactionSelectionPopover,
  SharePopup,
  type CommentCardProps,
  type ReactionSelectionType,
} from "../components";
import { useContentComments } from "../hooks/useContentComments";
import { useSharePopup } from "../hooks/useSharePopup";
import { COLORS } from "../theme";
import { useAppLanguage } from "../i18n";
import { formatRelativeTime } from "../utils/format-time";

type ReelScreenProps = {
  onBack: () => void;
  onOpenEditContent: (payload: {
    article: Omit<ArticleCardProps, "style">;
    contentId: number;
    initialText?: string | null;
  }) => void;
};

type ReelItem = {
  author: {
    avatarUrl: string;
    displayName: string;
    username: string;
  };
  commentNumber: number;
  createdAt: string;
  id: number;
  isOwner: boolean;
  isSaved: boolean;
  isShared: boolean;
  mediaFile: ContentItem["mediaFiles"][number];
  reaction: ContentItem["reaction"];
  reactionNumber: number;
  saveNumber: number;
  shareNumber: number;
  text: string | null;
};

type ReelMediaProps = {
  isActive: boolean;
  isPaused: boolean;
  mediaFile?: ReelItem["mediaFile"];
};

type ReelCardProps = {
  activeCommentContentId: number | null;
  bottomOffset: number;
  headerTopOffset: number;
  isActive: boolean;
  isPaused: boolean;
  item: ReelItem;
  onBack: () => void;
  onBlockPress: (item: ReelItem) => void;
  onCommentPress: (item: ReelItem) => void;
  onDeletePress: (item: ReelItem) => void;
  onEditPress: (item: ReelItem) => void;
  onReactionLongPress: (item: ReelItem, anchor: PopoverAnchor) => void;
  onReactionPress: (item: ReelItem) => void;
  onReactionPressOut: (event: GestureResponderEvent) => void;
  onReactionTouchMove: (event: GestureResponderEvent) => void;
  onReportPress: (item: ReelItem) => void;
  onSavePress: (item: ReelItem) => void;
  onSharePress: (item: ReelItem) => void;
  onTogglePlayback: (item: ReelItem) => void;
};

type ReelHeaderProps = {
  headerTopOffset: number;
  onBack: () => void;
  onMorePress?: () => void;
};

type PopoverAnchor = {
  height: number;
  width: number;
  x: number;
  y: number;
};

type ComposerMode =
  | { type: "create" }
  | { comment: CommentCardProps; type: "reply" };

type ActiveShareTarget = {
  contentId: number;
} | null;

function isVideoMedia(type: string) {
  return type.toLowerCase().startsWith("video");
}

function mapReelItem(item: ContentItem): ReelItem | null {
  const mediaFile = Array.isArray(item.mediaFiles)
    ? item.mediaFiles[0]
    : undefined;

  if (!mediaFile?.url || !isVideoMedia(mediaFile.type)) {
    return null;
  }

  return {
    author: {
      avatarUrl: item.author?.avatarUrl ?? "",
      displayName: item.author?.displayName ?? item.author?.username ?? "",
      username: item.author?.username ?? "",
    },
    commentNumber:
      typeof item.commentNumber === "number" ? item.commentNumber : 0,
    createdAt: item.createdAt || item.updatedAt || new Date().toISOString(),
    id: item.id,
    isOwner: Boolean(item.isOwner),
    isSaved: Boolean(item.isSaved),
    isShared: Boolean(item.isShared),
    mediaFile,
    reaction: item.reaction ?? null,
    reactionNumber:
      typeof item.reactionNumber === "number" ? item.reactionNumber : 0,
    saveNumber: typeof item.saveNumber === "number" ? item.saveNumber : 0,
    shareNumber: typeof item.shareNumber === "number" ? item.shareNumber : 0,
    text: typeof item.text === "string" ? item.text : null,
  };
}

function getInitials(value: string) {
  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatCompactCount(value: number) {
  if (value < 1000) {
    return `${value}`;
  }

  if (value < 1_000_000) {
    const compactValue = value / 1000;
    return `${compactValue.toFixed(compactValue >= 10 ? 0 : 1).replace(/\.0$/, "")}k`;
  }

  const compactValue = value / 1_000_000;
  return `${compactValue.toFixed(compactValue >= 10 ? 0 : 1).replace(/\.0$/, "")}m`;
}

function ReelGradientOverlay() {
  const gradientId = useId().replace(/[:]/g, "-");

  return (
    <Svg
      height="100%"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      width="100%"
    >
      <Defs>
        <LinearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.5} />
          <Stop offset="0.55" stopColor="#000000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.8} />
        </LinearGradient>
      </Defs>
      <Rect fill={`url(#${gradientId})`} height="100%" width="100%" />
    </Svg>
  );
}

function ReelHeader({ headerTopOffset, onBack, onMorePress }: ReelHeaderProps) {
  const { t } = useAppLanguage();

  return (
    <View style={[styles.headerRow, { top: headerTopOffset }]}>
      <View style={styles.headerLeft}>
        <BackButton onPress={onBack} />
        <Text style={styles.headerTitle}>{t("reel_title")}</Text>
      </View>

      {onMorePress ? (
        <Pressable
          hitSlop={8}
          onPress={onMorePress}
          style={({ pressed }) => [
            styles.headerActionButton,
            pressed && styles.iconButtonPressed,
          ]}
        >
          <Ionicons color={COLORS.white} name="ellipsis-vertical" size={18} />
        </Pressable>
      ) : (
        <View style={styles.headerActionSpacer} />
      )}
    </View>
  );
}

function ReelMedia({ isActive, isPaused, mediaFile }: ReelMediaProps) {
  const videoRef = useRef<Video | null>(null);
  const [isVideoReady, setIsVideoReady] = useState(false);

  useEffect(() => {
    setIsVideoReady(false);
  }, [mediaFile?.url]);

  useEffect(() => {
    if (!videoRef.current || !isVideoReady) {
      return;
    }

    const syncPlaybackState = async () => {
      try {
        if (isActive && !isPaused) {
          await videoRef.current?.playAsync();
          return;
        }

        await videoRef.current?.pauseAsync();
      } catch {
        // Ignore playback sync errors and let the next state update retry.
      }
    };

    void syncPlaybackState();
  }, [isActive, isPaused, isVideoReady, mediaFile?.url]);

  if (!mediaFile) {
    return <View style={[styles.mediaLayer, styles.mediaFallback]} />;
  }

  return (
    <View style={[styles.mediaLayer, styles.videoContainer]}>
      <Video
        isLooping
        onReadyForDisplay={() => {
          setIsVideoReady(true);
        }}
        pointerEvents="none"
        ref={videoRef}
        resizeMode={ResizeMode.CONTAIN}
        shouldPlay={false}
        source={{ uri: mediaFile.url }}
        style={styles.videoMedia}
        useNativeControls={false}
      />
    </View>
  );
}

function ReelReactionIcon({
  reaction,
}: {
  reaction: ReactionSelectionType | null | undefined;
}) {
  switch (reaction) {
    case "haha":
      return <HahaIcon height={24} width={24} />;
    case "angry":
      return <AngryIcon height={24} width={24} />;
    case "love":
      return <LoveIcon height={24} width={24} />;
    case "sad":
      return <SadIcon height={24} width={24} />;
    case "wow":
      return <WowIcon height={24} width={24} />;
    case "like":
      return <ThumbsUpIcon height={22} width={22} />;
    default:
      return <ThumbsUpDefaultIcon height={22} width={22} />;
  }
}

function ReelActionButton({
  active = false,
  count,
  icon,
  iconName,
  iconSize = 24,
  onLongPress,
  onPress,
  onPressOut,
  onTouchMove,
  pressRetentionOffset,
  withAnchor = false,
}: {
  active?: boolean;
  count: number;
  icon?: ReactNode;
  iconName: keyof typeof Ionicons.glyphMap;
  iconSize?: number;
  onLongPress?: (anchor?: PopoverAnchor) => void;
  onPress?: (anchor?: PopoverAnchor) => void;
  onPressOut?: (event: GestureResponderEvent) => void;
  onTouchMove?: (event: GestureResponderEvent) => void;
  pressRetentionOffset?:
    | number
    | { bottom: number; left: number; right: number; top: number };
  withAnchor?: boolean;
}) {
  const buttonWrapRef = useRef<View | null>(null);

  const resolveAnchor = (callback?: (anchor?: PopoverAnchor) => void) => {
    if (!callback) {
      return;
    }

    if (!withAnchor) {
      callback();
      return;
    }

    buttonWrapRef.current?.measureInWindow((x, y, width, height) => {
      callback({ height, width, x, y });
    });
  };

  return (
    <View style={styles.railItem}>
      <View collapsable={false} ref={buttonWrapRef}>
        <Pressable
          delayLongPress={220}
          hitSlop={8}
          onLongPress={() => {
            resolveAnchor(onLongPress);
          }}
          onPress={() => {
            resolveAnchor(onPress);
          }}
          onPressOut={onPressOut}
          onTouchMove={onTouchMove}
          pressRetentionOffset={pressRetentionOffset}
          style={({ pressed }) => [
            styles.railButton,
            pressed && styles.iconButtonPressed,
          ]}
        >
          {icon ?? (
            <Ionicons
              color={active ? COLORS.primary : COLORS.white}
              name={iconName}
              size={iconSize}
            />
          )}
        </Pressable>
      </View>
      <Text style={styles.railCount}>{formatCompactCount(count)}</Text>
    </View>
  );
}

function ReelCard({
  activeCommentContentId,
  bottomOffset,
  headerTopOffset,
  isActive,
  isPaused,
  item,
  onBack,
  onBlockPress,
  onCommentPress,
  onDeletePress,
  onEditPress,
  onReactionLongPress,
  onReactionPress,
  onReactionPressOut,
  onReactionTouchMove,
  onReportPress,
  onSavePress,
  onSharePress,
  onTogglePlayback,
}: ReelCardProps) {
  const { t } = useAppLanguage();
  const [isMoreOptionVisible, setIsMoreOptionVisible] = useState(false);
  const initials = useMemo(
    () =>
      getInitials(
        item.author.displayName || item.author.username || t("reel_title"),
      ),
    [item.author.displayName, item.author.username, t],
  );
  const caption = typeof item.text === "string" ? item.text.trim() : "";
  const displayName =
    item.author.username.trim() ||
    item.author.displayName.trim() ||
    t("common_user");

  useEffect(() => {
    if (!isActive) {
      setIsMoreOptionVisible(false);
    }
  }, [isActive]);

  return (
    <View style={styles.card}>
      <ReelMedia
        isActive={isActive}
        isPaused={isPaused}
        mediaFile={item.mediaFile}
      />
      <View pointerEvents="box-none" style={styles.overlayLayer}>
        <ReelGradientOverlay />
        <Pressable
          onPress={() => {
            onTogglePlayback(item);
          }}
          style={[
            styles.mediaTapSurface,
            {
              bottom: bottomOffset + 120,
              top: headerTopOffset + 56,
            },
          ]}
        />
        {isActive && isPaused ? (
          <View pointerEvents="none" style={styles.playbackStateBadge}>
            <Ionicons color={COLORS.white} name="play" size={28} />
          </View>
        ) : null}

        <ReelHeader
          headerTopOffset={headerTopOffset}
          onBack={onBack}
          onMorePress={() => {
            setIsMoreOptionVisible(true);
          }}
        />

        <View style={[styles.captionBlock, { bottom: bottomOffset }]}>
          <View style={styles.authorRow}>
            <View style={styles.avatarRing}>
              {item.author.avatarUrl ? (
                <Image
                  source={{ uri: item.author.avatarUrl }}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarFallbackText}>
                    {initials || "ME"}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.authorMeta}>
              <View style={styles.authorTextRow}>
                <Text numberOfLines={1} style={styles.usernameText}>
                  {displayName}
                </Text>
                <Text numberOfLines={1} style={styles.timeText}>
                  {`• ${formatRelativeTime(item.createdAt, t)}`}
                </Text>
              </View>
            </View>
          </View>

          {caption ? (
            <Text numberOfLines={4} style={styles.captionText}>
              {caption}
            </Text>
          ) : null}
        </View>

        <View style={[styles.actionRail, { bottom: bottomOffset }]}>
          <ReelActionButton
            active={Boolean(item.reaction)}
            count={item.reactionNumber}
            icon={<ReelReactionIcon reaction={item.reaction} />}
            iconName="heart-outline"
            withAnchor
            onLongPress={(anchor) => {
              if (anchor) {
                onReactionLongPress(item, anchor);
              }
            }}
            onPress={() => {
              void onReactionPress(item);
            }}
            onPressOut={onReactionPressOut}
            onTouchMove={onReactionTouchMove}
            pressRetentionOffset={{
              bottom: 32,
              left: 220,
              right: 220,
              top: 120,
            }}
          />
          <ReelActionButton
            active={activeCommentContentId === item.id}
            count={item.commentNumber}
            iconName="chatbubble-outline"
            onPress={() => {
              onCommentPress(item);
            }}
          />
          <ReelActionButton
            active={item.isShared}
            count={item.shareNumber}
            iconName="share-social-outline"
            onPress={() => {
              onSharePress(item);
            }}
          />
          <ReelActionButton
            active={item.isSaved}
            count={item.saveNumber}
            iconName={item.isSaved ? "bookmark" : "bookmark-outline"}
            iconSize={22}
            onPress={() => {
              onSavePress(item);
            }}
          />
        </View>

        {isMoreOptionVisible ? (
          <View style={styles.moreOptionOverlay}>
            <Pressable
              onPress={() => {
                setIsMoreOptionVisible(false);
              }}
              style={styles.moreOptionBackdrop}
            />
            <MoreOptionPopover
              isOwner={item.isOwner}
              onBlockPress={() => {
                setIsMoreOptionVisible(false);
                onBlockPress(item);
              }}
              onDeletePress={() => {
                setIsMoreOptionVisible(false);
                onDeletePress(item);
              }}
              onEditPress={() => {
                setIsMoreOptionVisible(false);
                onEditPress(item);
              }}
              onReportPress={() => {
                setIsMoreOptionVisible(false);
                onReportPress(item);
              }}
              style={[
                styles.moreOptionPopover,
                {
                  top: headerTopOffset + 48,
                },
              ]}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

function mapReelItemToArticle(item: ReelItem): Omit<ArticleCardProps, "style"> {
  return {
    author: item.author,
    commentNumber: item.commentNumber,
    createdAt: item.createdAt,
    id: item.id,
    isOwner: item.isOwner,
    isSaved: item.isSaved,
    isShared: item.isShared,
    mediaFiles: item.mediaFile ? [item.mediaFile] : [],
    mentionedUsers: [],
    reaction: item.reaction,
    reactionNumber: item.reactionNumber,
    saveNumber: item.saveNumber,
    shareNumber: item.shareNumber,
    text: item.text,
    updatedAt: item.createdAt,
  };
}

export function ReelScreen({ onBack, onOpenEditContent }: ReelScreenProps) {
  const { t } = useAppLanguage();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isMountedRef = useRef(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [items, setItems] = useState<ReelItem[]>([]);
  const [viewportHeight, setViewportHeight] = useState(windowHeight);
  const [pausedReelId, setPausedReelId] = useState<number | null>(null);
  const [activeReactionTargetId, setActiveReactionTargetId] = useState<
    number | null
  >(null);
  const [hoveredReaction, setHoveredReaction] =
    useState<ReactionSelectionType | null>(null);
  const [reactionPickerPosition, setReactionPickerPosition] = useState({
    left: 12,
    top: 12,
  });
  const [isReelListScrollEnabled, setIsReelListScrollEnabled] = useState(true);
  const [activeCommentContentId, setActiveCommentContentId] = useState<
    number | null
  >(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [composerMode, setComposerMode] = useState<ComposerMode>({
    type: "create",
  });
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const flatListRef = useRef<FlatList<ReelItem> | null>(null);
  const suppressNextReactionPressRef = useRef(false);
  const reactionPickerBoundsRef = useRef<LayoutRectangle | null>(null);
  const reactionOptionLayoutsRef = useRef<
    Partial<Record<ReactionSelectionType, LayoutRectangle>>
  >({});
  const reactionPickerWrapRef = useRef<View | null>(null);
  const headerTopOffset =
    Platform.OS === "ios" ? 48 : (NativeStatusBar.currentHeight ?? 0) + 12;
  const bottomOffset = Platform.OS === "ios" ? 48 : 24;

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;

    const loadReels = async () => {
      try {
        const nextItems = await getReelItems();

        if (isCancelled) {
          return;
        }

        const mappedItems = nextItems
          .map(mapReelItem)
          .filter((item): item is ReelItem => item !== null);

        setItems(mappedItems);
        setLoadError(null);
      } catch (error) {
        if (!isCancelled) {
          setItems([]);
          setLoadError(
            error instanceof Error ? error.message : t("common_retry_message"),
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadReels();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    setActiveIndex((currentIndex) =>
      Math.min(currentIndex, Math.max(items.length - 1, 0)),
    );
  }, [items.length]);

  useEffect(() => {
    if (!items.length || !viewportHeight) {
      return;
    }

    flatListRef.current?.scrollToOffset({
      animated: false,
      offset: activeIndex * viewportHeight,
    });
  }, [activeIndex, items.length, viewportHeight]);

  useEffect(() => {
    setActiveReactionTargetId(null);
    setHoveredReaction(null);
    setIsReelListScrollEnabled(true);
    setPausedReelId(null);
    reactionPickerBoundsRef.current = null;
    reactionOptionLayoutsRef.current = {};
  }, [activeIndex]);

  useEffect(() => {
    setCommentDraft("");
    setComposerMode({ type: "create" });
  }, [activeCommentContentId]);

  const patchItem = (reelId: number, patch: Partial<ReelItem>) => {
    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === reelId ? { ...item, ...patch } : item,
      ),
    );
  };

  const removeItem = (reelId: number) => {
    setItems((currentItems) =>
      currentItems.filter((item) => item.id !== reelId),
    );
  };

  const handleTogglePlayback = (item: ReelItem) => {
    setPausedReelId((currentValue) =>
      currentValue === item.id ? null : item.id,
    );
  };

  const {
    currentProfile,
    flatComments,
    insertComment,
    isInitialLoading: isCommentsInitialLoading,
    isListScrollEnabled: isCommentListScrollEnabled,
    isLoadingMore: isLoadingMoreComments,
    loadMoreComments,
  } = useContentComments({
    contentId: activeCommentContentId,
    enabled: activeCommentContentId !== null,
    onCommentCountChange: (delta) => {
      if (activeCommentContentId === null) {
        return;
      }

      patchItem(activeCommentContentId, {
        commentNumber: Math.max(
          0,
          (items.find((item) => item.id === activeCommentContentId)
            ?.commentNumber ?? 0) + delta,
        ),
      });
    },
    onReplyPress: (comment) => {
      setCommentDraft("");
      setComposerMode({
        comment,
        type: "reply",
      });
    },
  });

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
        t("common_share_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    },
    onSuccess: (target) => {
      patchItem(target.contentId, {
        isShared: true,
        shareNumber: Math.max(
          0,
          (items.find((item) => item.id === target.contentId)?.shareNumber ??
            0) + 1,
        ),
      });
    },
  });

  const activeReactionTarget = useMemo(
    () => items.find((item) => item.id === activeReactionTargetId) ?? null,
    [activeReactionTargetId, items],
  );
  const activeCommentItem = useMemo(
    () => items.find((item) => item.id === activeCommentContentId) ?? null,
    [activeCommentContentId, items],
  );
  const currentCommentUser = useMemo(
    () => ({
      avatarUrl: currentProfile?.avatarUrl ?? "",
      displayName: currentProfile?.displayName || t("common_you"),
    }),
    [currentProfile, t],
  );
  const currentShareUser = useMemo(
    () => ({
      avatarUrl: currentProfile?.avatarUrl ?? "",
      displayName: currentProfile?.displayName || t("common_you"),
    }),
    [currentProfile, t],
  );
  const composerModeLabel =
    composerMode.type === "reply"
      ? t("common_reply_to", {
          name: composerMode.comment.commenter.displayName,
        })
      : null;

  const closeReactionPicker = () => {
    setIsReelListScrollEnabled(true);
    setHoveredReaction(null);
    setActiveReactionTargetId(null);
    reactionPickerBoundsRef.current = null;
    reactionOptionLayoutsRef.current = {};
  };

  const handleReactionPickerLayout = () => {
    requestAnimationFrame(() => {
      reactionPickerWrapRef.current?.measureInWindow((x, y, width, height) => {
        reactionPickerBoundsRef.current = { height, width, x, y };
      });
    });
  };

  const handleReactionOptionLayout = (
    nextReaction: ReactionSelectionType,
    layout: LayoutRectangle,
  ) => {
    reactionOptionLayoutsRef.current[nextReaction] = layout;
  };

  const getReactionAtPosition = (
    pageX: number,
    pageY: number,
  ): ReactionSelectionType | "outside" | null => {
    const pickerBounds = reactionPickerBoundsRef.current;

    if (!pickerBounds) {
      return null;
    }

    const insidePicker =
      pageX >= pickerBounds.x &&
      pageX <= pickerBounds.x + pickerBounds.width &&
      pageY >= pickerBounds.y &&
      pageY <= pickerBounds.y + pickerBounds.height;

    if (!insidePicker) {
      return "outside";
    }

    for (const reactionKey of REACTION_OPTIONS) {
      const optionLayout = reactionOptionLayoutsRef.current[reactionKey];

      if (!optionLayout) {
        continue;
      }

      const optionLeft = pickerBounds.x + optionLayout.x;
      const optionTop = pickerBounds.y + optionLayout.y;
      const insideOption =
        pageX >= optionLeft &&
        pageX <= optionLeft + optionLayout.width &&
        pageY >= optionTop &&
        pageY <= optionTop + optionLayout.height;

      if (insideOption) {
        return reactionKey;
      }
    }

    return null;
  };

  const handleReactionLongPress = (item: ReelItem, anchor: PopoverAnchor) => {
    suppressNextReactionPressRef.current = true;
    setHoveredReaction(null);
    setIsReelListScrollEnabled(false);
    const popoverWidth = 330;
    const edgePadding = 12;
    const left = Math.min(
      Math.max(anchor.x + anchor.width / 2 - popoverWidth / 2, edgePadding),
      windowWidth - popoverWidth - edgePadding,
    );

    setReactionPickerPosition({
      left,
      top: Math.max(anchor.y - 76, edgePadding),
    });
    setActiveReactionTargetId(item.id);
  };

  const handleReactionPress = async (item: ReelItem) => {
    if (suppressNextReactionPressRef.current) {
      suppressNextReactionPressRef.current = false;
      return;
    }

    closeReactionPicker();

    const previousReaction = item.reaction;
    const nextReaction = previousReaction === null ? "like" : null;
    const countDelta = previousReaction === null ? 1 : -1;

    patchItem(item.id, {
      reaction: nextReaction,
      reactionNumber: Math.max(item.reactionNumber + countDelta, 0),
    });

    try {
      if (previousReaction === null) {
        await createContentReaction(item.id, "like");
      } else {
        await deleteContentReaction(item.id);
      }
    } catch (error) {
      patchItem(item.id, {
        reaction: previousReaction,
        reactionNumber: item.reactionNumber,
      });
      Alert.alert(
        t("common_update_reaction_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleReactionSelect = async (nextReaction: ReactionSelectionType) => {
    if (!activeReactionTarget) {
      return;
    }

    if (activeReactionTarget.reaction === nextReaction) {
      closeReactionPicker();
      return;
    }

    const previousReaction = activeReactionTarget.reaction;
    const countDelta = previousReaction === null ? 1 : 0;

    patchItem(activeReactionTarget.id, {
      reaction: nextReaction,
      reactionNumber: Math.max(
        0,
        activeReactionTarget.reactionNumber + countDelta,
      ),
    });
    suppressNextReactionPressRef.current = false;
    closeReactionPicker();

    try {
      if (previousReaction === null) {
        await createContentReaction(activeReactionTarget.id, nextReaction);
      } else {
        await updateContentReaction(activeReactionTarget.id, nextReaction);
      }
    } catch (error) {
      patchItem(activeReactionTarget.id, {
        reaction: previousReaction,
        reactionNumber: activeReactionTarget.reactionNumber,
      });
      Alert.alert(
        t("common_update_reaction_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleReactionTouchMove = (event: GestureResponderEvent) => {
    if (activeReactionTargetId === null) {
      return;
    }

    const hovered = getReactionAtPosition(
      event.nativeEvent.pageX,
      event.nativeEvent.pageY,
    );

    if (hovered === "outside") {
      setHoveredReaction(null);
      return;
    }

    setHoveredReaction(hovered);
  };

  const handleReactionPressOut = (event: GestureResponderEvent) => {
    if (activeReactionTargetId === null) {
      return;
    }

    const hovered = getReactionAtPosition(
      event.nativeEvent.pageX,
      event.nativeEvent.pageY,
    );

    if (hovered && hovered !== "outside") {
      void handleReactionSelect(hovered);
      return;
    }

    closeReactionPicker();
  };

  const handleSharePress = async (item: ReelItem) => {
    if (item.isShared) {
      try {
        await unshareContent(item.id);
        patchItem(item.id, {
          isShared: false,
          shareNumber: Math.max(item.shareNumber - 1, 0),
        });
      } catch (error) {
        Alert.alert(
          t("common_unshare_failed"),
          error instanceof Error ? error.message : t("common_retry_message"),
        );
      }
      return;
    }

    if (item.isOwner) {
      Alert.alert(
        t("common_share_failed"),
        t("common_share_own_content_unavailable"),
      );
      return;
    }

    openSharePopup({ contentId: item.id });
  };

  const handleSavePress = async (item: ReelItem) => {
    const previousIsSaved = item.isSaved;
    const countDelta = previousIsSaved ? -1 : 1;

    patchItem(item.id, {
      isSaved: !previousIsSaved,
      saveNumber: Math.max(item.saveNumber + countDelta, 0),
    });

    try {
      if (previousIsSaved) {
        await unsaveContent(item.id);
      } else {
        await saveContent(item.id);
      }
    } catch (error) {
      patchItem(item.id, {
        isSaved: previousIsSaved,
        saveNumber: item.saveNumber,
      });
      Alert.alert(
        previousIsSaved ? t("common_unsave_failed") : t("common_save_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleBlockPress = async (item: ReelItem) => {
    try {
      await blockUser(item.author.username);
      removeItem(item.id);
    } catch (error) {
      Alert.alert(
        t("common_block_user_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleDeletePress = async (item: ReelItem) => {
    try {
      await deleteContent(item.id);
      removeItem(item.id);
    } catch (error) {
      Alert.alert(
        t("common_delete_content_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    }
  };

  const handleEditPress = (item: ReelItem) => {
    onOpenEditContent({
      article: mapReelItemToArticle(item),
      contentId: item.id,
      initialText: item.text,
    });
  };

  const handleReportPress = () => {
    Alert.alert(t("common_report_title"), t("common_report_unavailable"));
  };

  const handleCommentPress = (item: ReelItem) => {
    closeReactionPicker();
    setActiveCommentContentId(item.id);
  };

  const handleCloseCommentSheet = () => {
    Keyboard.dismiss();
    setActiveCommentContentId(null);
    setCommentDraft("");
    setComposerMode({ type: "create" });
  };

  const handleSubmitComment = async () => {
    if (
      !activeCommentContentId ||
      !commentDraft.trim() ||
      isSubmittingComment
    ) {
      return;
    }

    setIsSubmittingComment(true);

    try {
      const createdComment = await createComment(activeCommentContentId, {
        parentCommentId:
          composerMode.type === "reply" ? composerMode.comment.id : undefined,
        text: commentDraft.trim(),
      });
      insertComment(createdComment);
      setCommentDraft("");
      setComposerMode({ type: "create" });
    } catch (error) {
      Alert.alert(
        t("common_send_comment_failed"),
        error instanceof Error ? error.message : t("common_retry_message"),
      );
    } finally {
      if (isMountedRef.current) {
        setIsSubmittingComment(false);
      }
    }
  };

  if (isLoading) {
    return (
      <View style={styles.stateScreen}>
        <ReelHeader headerTopOffset={headerTopOffset} onBack={onBack} />
        <ActivityIndicator color={COLORS.primary} size="small" />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.stateScreen}>
        <ReelHeader headerTopOffset={headerTopOffset} onBack={onBack} />
        <Text style={styles.stateText}>{loadError}</Text>
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.stateScreen}>
        <ReelHeader headerTopOffset={headerTopOffset} onBack={onBack} />
        <Text style={styles.stateText}>{t("reel_empty")}</Text>
      </View>
    );
  }

  return (
    <View
      onLayout={(event) => {
        const nextHeight = event.nativeEvent.layout.height;

        if (nextHeight > 0 && nextHeight !== viewportHeight) {
          setViewportHeight(nextHeight);
        }
      }}
      style={styles.screen}
    >
      <FlatList
        data={items}
        decelerationRate="fast"
        disableIntervalMomentum
        getItemLayout={(_, index) => ({
          index,
          length: viewportHeight,
          offset: viewportHeight * index,
        })}
        keyExtractor={(item) => String(item.id)}
        onMomentumScrollEnd={(event) => {
          if (!viewportHeight) {
            return;
          }

          const nextIndex = Math.round(
            event.nativeEvent.contentOffset.y / viewportHeight,
          );

          setActiveIndex((currentValue) =>
            currentValue === nextIndex ? currentValue : nextIndex,
          );
        }}
        pagingEnabled
        ref={flatListRef}
        renderItem={({ item, index }) => (
          <View style={{ height: viewportHeight }}>
            <ReelCard
              activeCommentContentId={activeCommentContentId}
              bottomOffset={bottomOffset}
              headerTopOffset={headerTopOffset}
              isActive={index === activeIndex}
              isPaused={pausedReelId === item.id}
              item={item}
              onBack={onBack}
              onBlockPress={(currentItem) => {
                void handleBlockPress(currentItem);
              }}
              onCommentPress={handleCommentPress}
              onDeletePress={(currentItem) => {
                void handleDeletePress(currentItem);
              }}
              onEditPress={handleEditPress}
              onReactionLongPress={handleReactionLongPress}
              onReactionPress={(currentItem) => {
                void handleReactionPress(currentItem);
              }}
              onReactionPressOut={handleReactionPressOut}
              onReactionTouchMove={handleReactionTouchMove}
              onReportPress={handleReportPress}
              onSavePress={(currentItem) => {
                void handleSavePress(currentItem);
              }}
              onSharePress={(currentItem) => {
                void handleSharePress(currentItem);
              }}
              onTogglePlayback={handleTogglePlayback}
            />
          </View>
        )}
        scrollEnabled={isReelListScrollEnabled}
        showsVerticalScrollIndicator={false}
        snapToAlignment="start"
        snapToInterval={viewportHeight}
        style={styles.list}
      />

      <Modal
        animationType="fade"
        transparent
        visible={activeReactionTargetId !== null}
        onRequestClose={closeReactionPicker}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            onPress={closeReactionPicker}
            style={styles.modalBackdrop}
          />
          <View
            collapsable={false}
            pointerEvents="box-none"
            ref={reactionPickerWrapRef}
            style={[
              styles.reactionPopoverWrap,
              {
                left: reactionPickerPosition.left,
                top: reactionPickerPosition.top,
              },
            ]}
          >
            <ReactionSelectionPopover
              activeReaction={hoveredReaction}
              onLayout={handleReactionPickerLayout}
              onOptionLayout={handleReactionOptionLayout}
              onSelect={(reaction) => {
                void handleReactionSelect(reaction);
              }}
            />
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={activeCommentContentId !== null}
        onRequestClose={handleCloseCommentSheet}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
          style={styles.commentModalOverlay}
        >
          <Pressable
            onPress={handleCloseCommentSheet}
            style={styles.commentModalBackdrop}
          />
          <View style={styles.commentSheet}>
            <View style={styles.commentSheetHandleRow}>
              <View style={styles.commentSheetHandle} />
            </View>

            <View style={styles.commentSheetHeader}>
              <Text style={styles.commentSheetTitle}>
                {t("common_comments")}
              </Text>
              <Text style={styles.commentSheetSubtitle}>
                {formatCompactCount(activeCommentItem?.commentNumber ?? 0)}
              </Text>
            </View>

            <CommentFlatList
              commentContainerStyle={styles.commentItem}
              comments={flatComments}
              contentContainerStyle={styles.commentListContent}
              emptyText={
                isCommentsInitialLoading
                  ? t("common_loading_comments")
                  : t("common_no_comments")
              }
              isLoadingMore={isLoadingMoreComments}
              scrollEnabled={isCommentListScrollEnabled}
              showsVerticalScrollIndicator={false}
              style={styles.commentList}
              onEndReached={() => {
                void loadMoreComments();
              }}
            />

            <CommentComposer
              avatarUrl={currentCommentUser.avatarUrl}
              canSubmit={commentDraft.trim().length > 0 && !isSubmittingComment}
              displayName={currentCommentUser.displayName}
              isSubmitting={isSubmittingComment}
              modeLabel={composerModeLabel}
              value={commentDraft}
              onCancelMode={() => {
                setComposerMode({ type: "create" });
                setCommentDraft("");
              }}
              onChangeText={setCommentDraft}
              onSubmit={() => {
                void handleSubmitComment();
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={activeShareTarget !== null}
        onRequestClose={closeSharePopup}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
          style={styles.shareModalOverlay}
        >
          <Pressable
            onPress={closeSharePopup}
            style={styles.sharePopupBackdrop}
          />
          <SharePopup
            isSubmitting={isShareSubmitting}
            message={shareMessage}
            style={styles.sharePopup}
            user={currentShareUser}
            onChangeMessage={setShareMessage}
            onSharePress={() => {
              void submitShare();
            }}
          />
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.black,
  },
  list: {
    flex: 1,
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.black,
    overflow: "hidden",
  },
  mediaLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  mediaFallback: {
    backgroundColor: "#0B0F16",
  },
  overlayLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 20,
  },
  mediaTapSurface: {
    position: "absolute",
    left: 0,
    right: 88,
    zIndex: 6,
    elevation: 16,
  },
  playbackStateBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 72,
    height: 72,
    marginLeft: -36,
    marginTop: -36,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15,23,35,0.42)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    zIndex: 8,
    elevation: 18,
  },
  videoContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0B0F16",
  },
  videoMedia: {
    width: "100%",
    height: "100%",
  },
  headerRow: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 9,
    elevation: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  headerActionButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(15,23,35,0.4)",
  },
  headerActionSpacer: {
    width: 40,
    height: 40,
  },
  iconButtonPressed: {
    opacity: 0.72,
  },
  captionBlock: {
    position: "absolute",
    left: 16,
    right: 88,
    zIndex: 7,
    elevation: 18,
    gap: 12,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarRing: {
    width: 44,
    height: 44,
    borderRadius: 999,
    padding: 4,
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: "transparent",
    shadowColor: COLORS.black,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 8,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
  },
  avatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: COLORS.panelAlt,
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  authorMeta: {
    flex: 1,
    justifyContent: "center",
  },
  authorTextRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  usernameText: {
    color: "#F1F5F9",
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 24,
  },
  timeText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    lineHeight: 16,
  },
  captionText: {
    color: "rgba(255,255,255,0.95)",
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "500",
  },
  actionRail: {
    position: "absolute",
    right: 16,
    zIndex: 7,
    elevation: 18,
    alignItems: "center",
    gap: 12,
  },
  railItem: {
    alignItems: "center",
    gap: 4,
  },
  railButton: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(15,23,35,0.4)",
    shadowColor: COLORS.black,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 10,
  },
  railCount: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    textShadowColor: "rgba(0,0,0,0.24)",
    textShadowRadius: 6,
  },
  moreOptionOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 30,
  },
  moreOptionBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  moreOptionPopover: {
    position: "absolute",
    right: 16,
  },
  modalOverlay: {
    flex: 1,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "transparent",
  },
  reactionPopoverWrap: {
    position: "absolute",
    zIndex: 20,
    elevation: 30,
  },
  commentModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  commentModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.5)",
  },
  commentSheet: {
    height: "82%",
    overflow: "hidden",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: COLORS.screen,
  },
  commentSheetHandleRow: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 10,
    paddingBottom: 8,
  },
  commentSheetHandle: {
    width: 48,
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(100, 116, 139, 0.3)",
  },
  commentSheetHeader: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  commentSheetTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
  },
  commentSheetSubtitle: {
    color: COLORS.subtle,
    fontSize: 13,
    fontWeight: "600",
  },
  commentList: {
    flex: 1,
  },
  commentListContent: {
    paddingTop: 12,
    paddingBottom: 24,
  },
  shareModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sharePopupBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.38)",
  },
  sharePopup: {
    marginTop: "auto",
  },
  commentItem: {
    paddingHorizontal: 16,
  },
  stateScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.black,
  },
  stateText: {
    color: COLORS.subtle,
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 24,
  },
});
