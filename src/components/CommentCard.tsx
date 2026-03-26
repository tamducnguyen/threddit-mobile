import { useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Audio,
  InterruptionModeAndroid,
  InterruptionModeIOS,
  ResizeMode,
  Video,
  type AVPlaybackStatus,
} from "expo-av";
import * as VideoThumbnails from "expo-video-thumbnails";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutRectangle,
} from "react-native";
import AngryIcon from "../../assets/icons/angry-icon.svg";
import HahaIcon from "../../assets/icons/haha-icon.svg";
import LoveIcon from "../../assets/icons/love-icon.svg";
import SadIcon from "../../assets/icons/sad-icon.svg";
import ThumbsUpDefaultIcon from "../../assets/icons/thumbs-up-default-icon.svg";
import ThumbsUpIcon from "../../assets/icons/thumbs-up-icon.svg";
import WowIcon from "../../assets/icons/wow-icon.svg";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";
import { formatRelativeTime } from "../utils/format-time";
import { MoreOptionButton, type MoreOptionAnchor } from "./MoreOptionButton";
import {
  REACTION_OPTIONS,
  ReactionSelectionPopover,
  type ReactionSelectionType,
} from "./ReactionSelectionPopover";
import type { ArticleReaction } from "./ArticleCard";

export type ReactionType = ArticleReaction;

export type Commenter = {
  avatarUrl: string;
  displayName: string;
  username: string;
};

export type CommentMediaFile = {
  id: number;
  sortOrder: number;
  type: "video" | "audio" | "image";
  url: string;
};

export type CommentCardProps = {
  commenter: Commenter;
  createdAt: string;
  depth?: number;
  hasChildComment: boolean;
  hasMoreReplies?: boolean;
  id: number;
  isCommenter: boolean;
  isLoadingReplies?: boolean;
  isRepliesExpanded?: boolean;
  mediaFiles: CommentMediaFile[] | [];
  mentionedUsers: Commenter[] | [];
  onMorePress?: (id: number, anchor: MoreOptionAnchor) => void;
  onReactionPickerVisibilityChange?: (visible: boolean) => void;
  onReactionPress?: (id: number) => void;
  onReactionSelect?: (id: number, reaction: ReactionType) => void;
  onReplyPress?: (id: number) => void;
  onToggleRepliesPress?: (id: number) => void;
  parentCommentId: number | null;
  reaction: ReactionType | null;
  text: string | null;
  updatedAt: string;
};

let playbackAudioModeConfigured = false;

function getInitials(value: string) {
  const words = value.split(/[_\s-]+/).filter(Boolean);

  return words
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
}

function isUpdatedAfterCreated(createdAt: string, updatedAt: string) {
  const createdAtValue = new Date(createdAt).getTime();
  const updatedAtValue = new Date(updatedAt).getTime();

  if (Number.isNaN(createdAtValue) || Number.isNaN(updatedAtValue)) {
    return false;
  }

  return updatedAtValue > createdAtValue;
}

async function ensurePlaybackAudioModeAsync() {
  if (playbackAudioModeConfigured) {
    return;
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
    interruptionModeIOS: InterruptionModeIOS.DuckOthers,
    playThroughEarpieceAndroid: false,
    playsInSilentModeIOS: true,
    shouldDuckAndroid: true,
    staysActiveInBackground: false,
  });
  playbackAudioModeConfigured = true;
}

function isImageMedia(type: string) {
  return type.toLowerCase().startsWith("image");
}

function isVideoMedia(type: string) {
  return type.toLowerCase().startsWith("video");
}

function isAudioMedia(type: string) {
  return type.toLowerCase().startsWith("audio");
}

function formatMediaDuration(durationMillis?: number) {
  const totalSeconds = Math.max(Math.floor((durationMillis ?? 0) / 1000), 0);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${`${minutes}`.padStart(2, "0")}:${`${seconds}`.padStart(2, "0")}`;
  }

  return `${minutes}:${`${seconds}`.padStart(2, "0")}`;
}

function ReactionIcon({ reaction }: { reaction: ReactionType | null }) {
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

function CommentAvatar({ commenter }: { commenter: Commenter }) {
  const initials = getInitials(commenter.displayName || commenter.username);

  return (
    <View style={styles.avatarWrap}>
      {commenter.avatarUrl ? (
        <Image
          source={{ uri: commenter.avatarUrl }}
          style={styles.avatarImage}
        />
      ) : (
        <View style={styles.avatarFallback}>
          <Text style={styles.avatarFallbackText}>{initials}</Text>
        </View>
      )}
    </View>
  );
}

function formatMentionUsername(username: string) {
  return username.startsWith("@") ? username : `@${username}`;
}

function CommentMedia({ mediaFile }: { mediaFile: CommentMediaFile }) {
  const { t } = useAppLanguage();
  const soundRef = useRef<Audio.Sound | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [durationMillis, setDurationMillis] = useState(0);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);
  const isImage = isImageMedia(mediaFile.type);
  const isVideo = isVideoMedia(mediaFile.type);
  const isAudio = isAudioMedia(mediaFile.type);

  useEffect(() => {
    let isCancelled = false;

    const resolveThumbnail = async () => {
      if (!isVideo) {
        setPreviewUri(null);
        return;
      }

      try {
        const { uri } = await VideoThumbnails.getThumbnailAsync(mediaFile.url, {
          time: 1000,
        });

        if (!isCancelled) {
          setPreviewUri(uri);
        }
        return;
      } catch {
        try {
          const { uri } = await VideoThumbnails.getThumbnailAsync(
            mediaFile.url,
            {
              time: 0,
            },
          );

          if (!isCancelled) {
            setPreviewUri(uri);
          }
        } catch {
          if (!isCancelled) {
            setPreviewUri(null);
          }
        }
      }
    };

    void resolveThumbnail();

    return () => {
      isCancelled = true;
    };
  }, [isVideo, mediaFile.url]);

  useEffect(() => {
    setIsVideoPlaying(false);
    setIsVideoMuted(true);
  }, [mediaFile.url]);

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        void soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, []);

  const handleAudioPlaybackStatusUpdate = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) {
      return;
    }

    setDurationMillis(status.durationMillis ?? 0);
    setIsPlayingAudio(status.isPlaying);
    setPositionMillis(status.didJustFinish ? 0 : status.positionMillis);
  };

  const handleToggleAudioPlayback = async () => {
    setIsLoadingAudio(true);

    try {
      await ensurePlaybackAudioModeAsync();

      if (!soundRef.current) {
        const { sound } = await Audio.Sound.createAsync(
          { uri: mediaFile.url },
          {
            isLooping: false,
            progressUpdateIntervalMillis: 250,
            shouldPlay: true,
          },
          handleAudioPlaybackStatusUpdate,
        );

        soundRef.current = sound;
        return;
      }

      const status = await soundRef.current.getStatusAsync();

      if (!status.isLoaded) {
        return;
      }

      if (status.didJustFinish) {
        await soundRef.current.setPositionAsync(0);
      }

      if (status.isPlaying) {
        await soundRef.current.pauseAsync();
      } else {
        await soundRef.current.playAsync();
      }
    } finally {
      setIsLoadingAudio(false);
    }
  };

  if (isImage) {
    return <Image source={{ uri: mediaFile.url }} style={styles.mediaImage} />;
  }

  if (isVideo) {
    if (previewUri && !isVideoPlaying) {
      return (
        <View style={styles.mediaVideoWrap}>
          <Image source={{ uri: previewUri }} style={styles.mediaImage} />
          <View style={styles.videoControls}>
            <Pressable
              onPress={() => {
                void ensurePlaybackAudioModeAsync();
                setIsVideoPlaying(true);
              }}
              style={({ pressed }) => [
                styles.mediaControlButton,
                pressed && styles.actionPressed,
              ]}
            >
              <Ionicons color={COLORS.white} name="play" size={18} />
            </Pressable>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.mediaVideoWrap}>
        <Video
          isLooping
          isMuted={isVideoMuted}
          resizeMode={ResizeMode.COVER}
          shouldPlay={isVideoPlaying}
          source={{ uri: mediaFile.url }}
          style={styles.mediaImage}
          useNativeControls={false}
        />
        <View style={styles.videoControls}>
          <Pressable
            onPress={() => {
              void ensurePlaybackAudioModeAsync();
              setIsVideoPlaying((currentValue) => !currentValue);
            }}
            style={({ pressed }) => [
              styles.mediaControlButton,
              pressed && styles.actionPressed,
            ]}
          >
            <Ionicons
              color={COLORS.white}
              name={isVideoPlaying ? "pause" : "play"}
              size={18}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              void ensurePlaybackAudioModeAsync();
              setIsVideoMuted((currentValue) => !currentValue);
              setIsVideoPlaying(true);
            }}
            style={({ pressed }) => [
              styles.mediaControlButton,
              pressed && styles.actionPressed,
            ]}
          >
            <Ionicons
              color={COLORS.white}
              name={isVideoMuted ? "volume-mute" : "volume-high"}
              size={18}
            />
          </Pressable>
        </View>
      </View>
    );
  }

  const progress =
    durationMillis > 0 ? Math.min(positionMillis / durationMillis, 1) : 0;

  if (isAudio) {
    return (
      <View style={styles.audioSurface}>
        <View style={styles.audioHeader}>
          <View style={styles.audioLabelGroup}>
            <View style={styles.audioIconWrap}>
              <Ionicons color={COLORS.primary} name="musical-notes" size={20} />
            </View>
            <View>
              <Text style={styles.audioLabel}>{t("common_audio")}</Text>
              <Text style={styles.audioSubtitle}>
                {t("common_audio_tap_to_play")}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              void handleToggleAudioPlayback();
            }}
            style={({ pressed }) => [
              styles.audioPlayButton,
              pressed && styles.actionPressed,
            ]}
          >
            <Ionicons
              color={COLORS.white}
              name={
                isLoadingAudio ? "hourglass" : isPlayingAudio ? "pause" : "play"
              }
              size={18}
            />
          </Pressable>
        </View>

        <View style={styles.audioProgressTrack}>
          <View
            style={[styles.audioProgressFill, { width: `${progress * 100}%` }]}
          />
        </View>

        <View style={styles.audioTimeRow}>
          <Text style={styles.audioTimeText}>
            {formatMediaDuration(positionMillis)}
          </Text>
          <Text style={styles.audioTimeText}>
            {formatMediaDuration(durationMillis)}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.audioSurface}>
      <View style={styles.audioIconWrap}>
        <Ionicons color={COLORS.primary} name="musical-notes" size={20} />
      </View>
      <Text style={styles.audioLabel}>{t("common_audio")}</Text>
    </View>
  );
}

export function CommentCard({
  commenter,
  createdAt,
  depth = 0,
  hasChildComment,
  hasMoreReplies = false,
  id,
  isCommenter,
  isLoadingReplies = false,
  isRepliesExpanded = false,
  mediaFiles,
  mentionedUsers,
  onMorePress,
  onReactionPickerVisibilityChange,
  onReactionPress,
  onReactionSelect,
  onReplyPress,
  onToggleRepliesPress,
  parentCommentId,
  reaction,
  text,
  updatedAt,
}: CommentCardProps) {
  const { t } = useAppLanguage();
  const { width: windowWidth } = useWindowDimensions();
  const orderedMediaFiles = [...mediaFiles].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );
  const primaryMedia = orderedMediaFiles[0];
  const displayedTimestamp = formatRelativeTime(
    isUpdatedAfterCreated(createdAt, updatedAt) ? updatedAt : createdAt,
    t,
  );
  const trimmedText = typeof text === "string" ? text.trim() : "";
  const normalizedMentionedUsers = mentionedUsers.filter(
    (user) =>
      user &&
      typeof user.username === "string" &&
      user.username.trim().length > 0,
  );
  const indent = Math.min(depth * 20, 40);
  const repliesLabel = isLoadingReplies
    ? t("common_loading_replies")
    : isRepliesExpanded
      ? hasMoreReplies
        ? t("common_view_more_replies")
        : t("common_hide_replies")
      : t("common_view_replies");
  const reactionButtonWrapRef = useRef<View>(null);
  const pickerWrapRef = useRef<View>(null);
  const suppressNextReactionPressRef = useRef(false);
  const pickerBoundsRef = useRef<LayoutRectangle | null>(null);
  const optionLayoutsRef = useRef<
    Partial<Record<ReactionSelectionType, LayoutRectangle>>
  >({});
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [hoveredReaction, setHoveredReaction] =
    useState<ReactionSelectionType | null>(null);
  const [pickerPosition, setPickerPosition] = useState({
    left: 12,
    top: 12,
  });

  void parentCommentId;

  const closePicker = () => {
    onReactionPickerVisibilityChange?.(false);
    setHoveredReaction(null);
    setIsPickerVisible(false);
    pickerBoundsRef.current = null;
    optionLayoutsRef.current = {};
  };

  const handlePickerLayout = () => {
    requestAnimationFrame(() => {
      pickerWrapRef.current?.measureInWindow((x, y, width, height) => {
        pickerBoundsRef.current = { height, width, x, y };
      });
    });
  };

  const handleOptionLayout = (
    nextReaction: ReactionSelectionType,
    layout: LayoutRectangle,
  ) => {
    optionLayoutsRef.current[nextReaction] = layout;
  };

  const getReactionAtPosition = (
    pageX: number,
    pageY: number,
  ): ReactionSelectionType | "outside" | null => {
    const pickerBounds = pickerBoundsRef.current;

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
      const optionLayout = optionLayoutsRef.current[reactionKey];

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

  const handleReactionLongPress = () => {
    suppressNextReactionPressRef.current = true;
    setIsPickerVisible(true);
    setHoveredReaction(null);
    onReactionPickerVisibilityChange?.(true);
    reactionButtonWrapRef.current?.measureInWindow((x, y, width) => {
      const popoverWidth = 330;
      const edgePadding = 12;
      const left = Math.min(
        Math.max(x + width / 2 - popoverWidth / 2, edgePadding),
        windowWidth - popoverWidth - edgePadding,
      );

      setPickerPosition({
        left,
        top: Math.max(y - 72, edgePadding),
      });
    });
  };

  const handleReactionPress = () => {
    if (suppressNextReactionPressRef.current) {
      suppressNextReactionPressRef.current = false;
      return;
    }

    closePicker();
    onReactionPress?.(id);
  };

  const handleReactionSelect = (nextReaction: ReactionSelectionType) => {
    suppressNextReactionPressRef.current = false;
    closePicker();
    onReactionSelect?.(id, nextReaction);
  };

  const handleReactionTouchMove = (event: GestureResponderEvent) => {
    if (!isPickerVisible) {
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
    if (!isPickerVisible) {
      return;
    }

    const hovered = getReactionAtPosition(
      event.nativeEvent.pageX,
      event.nativeEvent.pageY,
    );

    if (hovered && hovered !== "outside") {
      handleReactionSelect(hovered);
      return;
    }

    closePicker();
  };

  return (
    <View style={[styles.card, indent > 0 && { marginLeft: indent }]}>
      <Modal
        animationType="fade"
        transparent
        visible={isPickerVisible}
        onRequestClose={closePicker}
      >
        <View style={styles.modalOverlay}>
          <Pressable onPress={closePicker} style={styles.modalBackdrop} />
          <View
            pointerEvents="box-none"
            ref={pickerWrapRef}
            style={[
              styles.popoverWrap,
              {
                left: pickerPosition.left,
                top: pickerPosition.top,
              },
            ]}
          >
            <ReactionSelectionPopover
              activeReaction={hoveredReaction}
              onLayout={handlePickerLayout}
              onOptionLayout={handleOptionLayout}
              onSelect={handleReactionSelect}
            />
          </View>
        </View>
      </Modal>

      <CommentAvatar commenter={commenter} />

      <View style={styles.content}>
        <View style={styles.metaRow}>
          <Text numberOfLines={1} style={styles.username}>
            {commenter.displayName || commenter.username}
          </Text>

          <Text numberOfLines={1} style={styles.timestamp}>
            {displayedTimestamp}
          </Text>
        </View>

        {normalizedMentionedUsers.length > 0 ? (
          <View style={styles.mentionsRow}>
            {normalizedMentionedUsers.map((user) => (
              <View key={user.username} style={styles.mentionChip}>
                <View style={styles.mentionAvatarWrap}>
                  {user.avatarUrl ? (
                    <Image
                      source={{ uri: user.avatarUrl }}
                      style={styles.mentionAvatarImage}
                    />
                  ) : (
                    <View style={styles.mentionAvatarFallback}>
                      <Text style={styles.mentionAvatarFallbackText}>
                        {getInitials(user.displayName || user.username)}
                      </Text>
                    </View>
                  )}
                </View>
                <Text numberOfLines={1} style={styles.mentionText}>
                  {formatMentionUsername(user.username)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {trimmedText ? <Text style={styles.text}>{trimmedText}</Text> : null}

        {primaryMedia ? (
          <View style={styles.mediaShell}>
            <CommentMedia mediaFile={primaryMedia} />
          </View>
        ) : null}

        <View style={styles.actionRow}>
          <View ref={reactionButtonWrapRef}>
            <Pressable
              delayLongPress={220}
              hitSlop={6}
              onLongPress={handleReactionLongPress}
              onPress={handleReactionPress}
              onPressOut={handleReactionPressOut}
              onTouchMove={handleReactionTouchMove}
              pressRetentionOffset={{
                bottom: 32,
                left: 220,
                right: 220,
                top: 120,
              }}
              style={({ pressed }) => [
                styles.reactionButton,
                pressed && styles.actionPressed,
              ]}
            >
              <ReactionIcon reaction={reaction} />
            </Pressable>
          </View>

          <Pressable
            hitSlop={6}
            onPress={() => onReplyPress?.(id)}
            style={({ pressed }) => [
              styles.replyButton,
              pressed && styles.actionPressed,
            ]}
          >
            <Text style={styles.replyText}>{t("common_reply")}</Text>
          </Pressable>

          <MoreOptionButton
            isOwner={isCommenter}
            onPress={(anchor) => onMorePress?.(id, anchor)}
            style={styles.moreButton}
          />
        </View>

        {hasChildComment ? (
          <Pressable
            hitSlop={6}
            onPress={() => onToggleRepliesPress?.(id)}
            style={({ pressed }) => [
              styles.viewRepliesButton,
              pressed && styles.viewRepliesButtonPressed,
            ]}
          >
            {isLoadingReplies ? (
              <ActivityIndicator color={COLORS.primary} size="small" />
            ) : null}
            <Text style={styles.viewRepliesText}>{repliesLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    width: "100%",
    paddingTop: 8,
  },
  avatarWrap: {
    width: 36,
    height: 36,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: COLORS.panel,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panel,
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
  },
  content: {
    flex: 1,
    alignSelf: "stretch",
    gap: 3.4,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  username: {
    color: "#F1F5F9",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    flexShrink: 1,
  },
  timestamp: {
    color: COLORS.subtle,
    fontSize: 10,
    lineHeight: 15,
  },
  mentionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  mentionChip: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.25)",
    backgroundColor: "rgba(59, 130, 246, 0.12)",
  },
  mentionAvatarWrap: {
    width: 18,
    height: 18,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: COLORS.panel,
  },
  mentionAvatarImage: {
    width: "100%",
    height: "100%",
  },
  mentionAvatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#11456A",
  },
  mentionAvatarFallbackText: {
    color: COLORS.white,
    fontSize: 8,
    fontWeight: "700",
  },
  mentionText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    flexShrink: 1,
  },
  text: {
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 22.75,
  },
  mediaShell: {
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panel,
  },
  mediaImage: {
    width: "100%",
    height: 171.25,
  },
  mediaVideoWrap: {
    position: "relative",
  },
  videoControls: {
    position: "absolute",
    right: 12,
    bottom: 12,
    flexDirection: "row",
    gap: 8,
  },
  audioSurface: {
    minHeight: 128,
    justifyContent: "space-between",
    backgroundColor: "#111827",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  audioIconWrap: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(59, 130, 246, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.24)",
  },
  audioHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  audioLabelGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  audioLabel: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  audioSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  audioPlayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  audioProgressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    overflow: "hidden",
  },
  audioProgressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  audioTimeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  audioTimeText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "500",
  },
  mediaControlButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    minHeight: 20,
  },
  reactionButton: {
    minWidth: 20,
    minHeight: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  replyButton: {
    minHeight: 20,
    justifyContent: "center",
  },
  replyText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16.5,
    letterSpacing: -0.55,
  },
  moreButton: {
    marginLeft: -4,
  },
  actionPressed: {
    opacity: 0.72,
  },
  viewRepliesButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  viewRepliesButtonPressed: {
    opacity: 0.72,
  },
  viewRepliesText: {
    color: COLORS.primary,
    fontSize: 15,
    lineHeight: 16.5,
    letterSpacing: -0.55,
  },
  modalOverlay: {
    flex: 1,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "transparent",
  },
  popoverWrap: {
    position: "absolute",
    zIndex: 10,
  },
});
