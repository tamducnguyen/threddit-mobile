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
import EmojiSelector, { Categories } from "react-native-emoji-selector";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

export type CommentComposerMentionUser = {
  avatarUrl: string;
  displayName: string;
  username: string;
};

export type CommentComposerAttachment = {
  isRemote?: boolean;
  mimeType?: string | null;
  type: "audio" | "image" | "video";
  uri: string;
};

type CommentComposerProps = {
  activePanel?: "emoji" | "mentions" | null;
  attachment?: CommentComposerAttachment | null;
  avatarUrl?: string;
  canSubmit?: boolean;
  disabled?: boolean;
  displayName?: string;
  isLoadingMoreMentions?: boolean;
  isMentionLoading?: boolean;
  isSubmitting?: boolean;
  mentionError?: string | null;
  mentionQuery?: string;
  mentionResults?: CommentComposerMentionUser[];
  mentionedUsers?: CommentComposerMentionUser[];
  modeLabel?: string | null;
  onAtPress?: () => void;
  onCameraPress?: () => void;
  onCancelMode?: () => void;
  onChangeText: (value: string) => void;
  onEmojiPress?: () => void;
  onFocus?: () => void;
  onImagePress?: () => void;
  onMentionEndReached?: () => void;
  onMentionQueryChange?: (value: string) => void;
  onMentionSelect?: (user: CommentComposerMentionUser) => void;
  onRemoveAttachment?: () => void;
  onRemoveMention?: (username: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  value: string;
};

let playbackAudioModeConfigured = false;

function getInitials(value: string | undefined) {
  if (!value) {
    return "";
  }

  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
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

function ActionButton({
  active = false,
  iconName,
  onPress,
}: {
  active?: boolean;
  iconName:
    | "at-outline"
    | "camera-outline"
    | "happy-outline"
    | "image-outline";
  onPress?: () => void;
}) {
  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        active && styles.actionButtonActive,
        pressed && styles.actionButtonPressed,
      ]}
    >
      <Ionicons
        color={active ? COLORS.primary : COLORS.muted}
        name={iconName}
        size={23}
      />
    </Pressable>
  );
}

function MentionChip({
  user,
  onRemove,
}: {
  onRemove?: (username: string) => void;
  user: CommentComposerMentionUser;
}) {
  return (
    <View style={styles.mentionChip}>
      <Text numberOfLines={1} style={styles.mentionChipText}>
        @{user.username}
      </Text>
      <Pressable
        hitSlop={6}
        onPress={() => onRemove?.(user.username)}
        style={({ pressed }) => [
          styles.mentionRemoveButton,
          pressed && styles.mentionRemoveButtonPressed,
        ]}
      >
        <Ionicons color={COLORS.subtle} name="close" size={14} />
      </Pressable>
    </View>
  );
}

function AttachmentPreview({
  attachment,
  onRemove,
}: {
  attachment: CommentComposerAttachment;
  onRemove?: () => void;
}) {
  const { t } = useAppLanguage();
  const soundRef = useRef<Audio.Sound | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [isVideoLoading, setIsVideoLoading] = useState(false);
  const [durationMillis, setDurationMillis] = useState(0);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);
  const isImage = attachment.type === "image";
  const isVideo = attachment.type === "video";
  const isAudio = attachment.type === "audio";

  useEffect(() => {
    let isCancelled = false;

    const resolveThumbnail = async () => {
      if (!isVideo) {
        setPreviewUri(null);
        setIsPreviewLoading(false);
        return;
      }

      setIsPreviewLoading(true);

      for (const time of [1000, 0]) {
        try {
          const { uri } = await VideoThumbnails.getThumbnailAsync(
            attachment.uri,
            { time },
          );

          if (!isCancelled) {
            setPreviewUri(uri);
            setIsPreviewLoading(false);
          }
          return;
        } catch {
          continue;
        }
      }

      if (!isCancelled) {
        setPreviewUri(null);
        setIsPreviewLoading(false);
      }
    };

    void resolveThumbnail();

    return () => {
      isCancelled = true;
    };
  }, [attachment.uri, isVideo]);

  useEffect(() => {
    setIsVideoPlaying(false);
    setIsVideoMuted(true);
    setIsVideoLoading(false);
    setDurationMillis(0);
    setPositionMillis(0);
    setIsPlayingAudio(false);
    setIsLoadingAudio(false);

    return () => {
      if (soundRef.current) {
        void soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, [attachment.uri]);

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
          { uri: attachment.uri },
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

  const progress =
    durationMillis > 0 ? Math.min(positionMillis / durationMillis, 1) : 0;

  return (
    <View style={styles.attachmentCard}>
      {isImage ? (
        <Image source={{ uri: attachment.uri }} style={styles.attachmentImage} />
      ) : isVideo ? (
        <View style={styles.attachmentVideoWrap}>
          {previewUri && !isVideoPlaying ? (
            <Image source={{ uri: previewUri }} style={styles.attachmentImage} />
          ) : (
            <Video
              isLooping
              isMuted={isVideoMuted}
              onError={() => {
                setIsVideoLoading(false);
              }}
              onLoadStart={() => {
                setIsVideoLoading(true);
              }}
              onReadyForDisplay={() => {
                setIsVideoLoading(false);
              }}
              resizeMode={ResizeMode.COVER}
              shouldPlay={isVideoPlaying}
              source={{ uri: attachment.uri }}
              style={styles.attachmentImage}
              useNativeControls={false}
            />
          )}

          {isPreviewLoading || isVideoLoading ? (
            <View style={styles.attachmentLoadingOverlay}>
              <ActivityIndicator color={COLORS.white} size="small" />
            </View>
          ) : null}

          <View style={styles.attachmentControls}>
            <Pressable
              onPress={() => {
                void ensurePlaybackAudioModeAsync();
                if (!isVideoPlaying) {
                  setIsVideoLoading(true);
                }
                setIsVideoPlaying((currentValue) => !currentValue);
              }}
              style={({ pressed }) => [
                styles.attachmentControlButton,
                pressed && styles.actionButtonPressed,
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
                styles.attachmentControlButton,
                pressed && styles.actionButtonPressed,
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
      ) : isAudio ? (
        <View style={styles.attachmentAudioSurface}>
          <View style={styles.attachmentAudioHeader}>
            <View style={styles.attachmentAudioLabelGroup}>
              <View style={styles.attachmentAudioIconWrap}>
                <Ionicons
                  color={COLORS.primary}
                  name="musical-notes"
                  size={20}
                />
              </View>
              <View>
                <Text style={styles.attachmentAudioTitle}>Audio</Text>
                <Text style={styles.attachmentAudioSubtitle}>
                  {t("common_audio_tap_to_play")}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                void handleToggleAudioPlayback();
              }}
              style={({ pressed }) => [
                styles.attachmentAudioPlayButton,
                pressed && styles.actionButtonPressed,
              ]}
            >
              {isLoadingAudio ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Ionicons
                  color={COLORS.white}
                  name={isPlayingAudio ? "pause" : "play"}
                  size={18}
                />
              )}
            </Pressable>
          </View>

          <View style={styles.attachmentAudioProgressTrack}>
            <View
              style={[
                styles.attachmentAudioProgressFill,
                { width: `${progress * 100}%` },
              ]}
            />
          </View>

          <View style={styles.attachmentAudioTimeRow}>
            <Text style={styles.attachmentAudioTimeText}>
              {formatMediaDuration(positionMillis)}
            </Text>
            <Text style={styles.attachmentAudioTimeText}>
              {formatMediaDuration(durationMillis)}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.attachmentFallback}>
          <Ionicons color={COLORS.primary} name="document-attach" size={24} />
          <Text style={styles.attachmentFallbackText}>
            {t("common_preview_not_supported")}
          </Text>
        </View>
      )}

      <Pressable
        hitSlop={8}
        onPress={onRemove}
        style={({ pressed }) => [
          styles.attachmentRemoveButton,
          pressed && styles.actionButtonPressed,
        ]}
      >
        <Ionicons color={COLORS.white} name="close" size={14} />
      </Pressable>
    </View>
  );
}

export function CommentComposer({
  activePanel = null,
  attachment = null,
  avatarUrl,
  canSubmit,
  disabled = false,
  displayName,
  isLoadingMoreMentions = false,
  isMentionLoading = false,
  isSubmitting = false,
  mentionError = null,
  mentionQuery = "",
  mentionResults = [],
  mentionedUsers = [],
  modeLabel = null,
  onAtPress,
  onCameraPress,
  onCancelMode,
  onChangeText,
  onEmojiPress,
  onFocus,
  onImagePress,
  onMentionEndReached,
  onMentionQueryChange,
  onMentionSelect,
  onRemoveAttachment,
  onRemoveMention,
  onSubmit,
  placeholder,
  value,
}: CommentComposerProps) {
  const { t } = useAppLanguage();
  const initials = getInitials(displayName);
  const resolvedPlaceholder = placeholder ?? t("common_write_comment_placeholder");
  const resolvedCanSubmit =
    canSubmit ??
    ((value.trim().length > 0 || Boolean(attachment)) &&
      !disabled &&
      !isSubmitting);

  return (
    <View style={styles.footer}>
      <View style={styles.inner}>
        {modeLabel ? (
          <View style={styles.modeBanner}>
            <Text numberOfLines={1} style={styles.modeBannerText}>
              {modeLabel}
            </Text>

            <Pressable
              hitSlop={6}
              onPress={onCancelMode}
              style={({ pressed }) => [
                styles.modeBannerButton,
                pressed && styles.actionButtonPressed,
              ]}
            >
              <Ionicons color={COLORS.subtle} name="close" size={16} />
            </Pressable>
          </View>
        ) : null}

        {mentionedUsers.length > 0 ? (
          <View style={styles.mentionsRow}>
            {mentionedUsers.map((user) => (
              <MentionChip
                key={user.username}
                onRemove={onRemoveMention}
                user={user}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.topRow}>
          <View style={styles.avatarBorder}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarFallbackText}>
                  {initials || getInitials(t("common_you"))}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.inputWrap}>
            <TextInput
              multiline
              placeholder={resolvedPlaceholder}
              placeholderTextColor={COLORS.subtle}
              selectionColor={COLORS.primary}
              style={styles.input}
              textAlignVertical="center"
              value={value}
              onChangeText={onChangeText}
              onFocus={onFocus}
            />
          </View>
        </View>

        {attachment ? (
          <AttachmentPreview
            attachment={attachment}
            onRemove={onRemoveAttachment}
          />
        ) : null}

        {activePanel === "mentions" ? (
          <View style={styles.panelShell}>
            <View style={styles.panelSearchWrap}>
              <Ionicons
                color={COLORS.subtle}
                name="search-outline"
                size={18}
              />
              <TextInput
                placeholder={t("common_search_friends")}
                placeholderTextColor={COLORS.subtle}
                selectionColor={COLORS.primary}
                style={styles.panelSearchInput}
                value={mentionQuery}
                onChangeText={onMentionQueryChange}
              />
            </View>

            <FlatList
              data={mentionResults}
              keyExtractor={(item) => item.username}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={styles.panelState}>
                  {isMentionLoading ? (
                    <ActivityIndicator color={COLORS.primary} size="small" />
                  ) : (
                    <Text style={styles.panelMessage}>
                      {mentionError || t("common_no_friend_suggestions")}
                    </Text>
                  )}
                </View>
              }
              ListFooterComponent={
                isLoadingMoreMentions ? (
                  <View style={styles.panelFooter}>
                    <ActivityIndicator color={COLORS.primary} size="small" />
                  </View>
                ) : null
              }
              onEndReached={() => {
                onMentionEndReached?.();
              }}
              onEndReachedThreshold={0.8}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => onMentionSelect?.(item)}
                  style={({ pressed }) => [
                    styles.mentionRow,
                    pressed && styles.mentionRowPressed,
                  ]}
                >
                  <View style={styles.mentionAvatarWrap}>
                    {item.avatarUrl ? (
                      <Image
                        source={{ uri: item.avatarUrl }}
                        style={styles.mentionAvatarImage}
                      />
                    ) : (
                      <View style={styles.mentionAvatarFallback}>
                        <Text style={styles.mentionAvatarFallbackText}>
                          {getInitials(item.displayName || item.username)}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.mentionMeta}>
                    <Text numberOfLines={1} style={styles.mentionName}>
                      {item.displayName}
                    </Text>
                    <Text numberOfLines={1} style={styles.mentionUsername}>
                      @{item.username}
                    </Text>
                  </View>
                </Pressable>
              )}
              showsVerticalScrollIndicator={false}
              style={styles.mentionList}
            />
          </View>
        ) : null}

        {activePanel === "emoji" ? (
          <View style={styles.emojiPicker}>
            <EmojiSelector
              category={Categories.emotion}
              columns={8}
              onEmojiSelected={(emoji) => onChangeText(`${value}${emoji}`)}
              placeholder={t("common_search_emoji")}
              showHistory={false}
              showSearchBar={false}
              showSectionTitles={false}
              showTabs
              theme={COLORS.primary}
            />
          </View>
        ) : null}

        <View style={styles.actionRow}>
          <ActionButton
            active={activePanel === "mentions"}
            iconName="at-outline"
            onPress={onAtPress}
          />
          <ActionButton
            active={activePanel === "emoji"}
            iconName="happy-outline"
            onPress={onEmojiPress}
          />
          <ActionButton iconName="camera-outline" onPress={onCameraPress} />
          <ActionButton iconName="image-outline" onPress={onImagePress} />

          <Pressable
            disabled={!resolvedCanSubmit}
            hitSlop={8}
            onPress={onSubmit}
            style={({ pressed }) => [
              styles.sendWrap,
              !resolvedCanSubmit && styles.sendWrapDisabled,
              pressed && resolvedCanSubmit && styles.sendWrapPressed,
            ]}
          >
            <View style={styles.sendButton}>
              {isSubmitting ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Ionicons color={COLORS.white} name="paper-plane" size={22} />
              )}
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#2D3748",
    backgroundColor: "#161B22",
    paddingTop: 13,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  inner: {
    gap: 16,
    width: "100%",
  },
  modeBanner: {
    minHeight: 36,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "rgba(59, 130, 246, 0.12)",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  modeBannerText: {
    flex: 1,
    color: "#DBEAFE",
    fontSize: 13,
    fontWeight: "600",
  },
  modeBannerButton: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  mentionsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  mentionChip: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    backgroundColor: "rgba(59, 130, 246, 0.14)",
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 8,
  },
  mentionChipText: {
    color: "#DBEAFE",
    fontSize: 12,
    fontWeight: "700",
  },
  mentionRemoveButton: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  mentionRemoveButtonPressed: {
    opacity: 0.72,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
  },
  avatarBorder: {
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2D3748",
    padding: 1,
    overflow: "hidden",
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
    backgroundColor: COLORS.panel,
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
  },
  inputWrap: {
    flex: 1,
    minHeight: 40,
    borderRadius: 16,
    backgroundColor: "rgba(30, 41, 59, 0.8)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: "center",
  },
  input: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
    minHeight: 20,
    maxHeight: 96,
    paddingVertical: 0,
  },
  attachmentCard: {
    minHeight: 104,
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panel,
  },
  attachmentImage: {
    width: "100%",
    height: 160,
  },
  attachmentVideoWrap: {
    position: "relative",
  },
  attachmentLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.18)",
  },
  attachmentControls: {
    position: "absolute",
    right: 12,
    bottom: 12,
    flexDirection: "row",
    gap: 8,
  },
  attachmentControlButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
  },
  attachmentAudioSurface: {
    minHeight: 128,
    justifyContent: "space-between",
    backgroundColor: "#111827",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  attachmentAudioHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  attachmentAudioLabelGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  attachmentAudioIconWrap: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(59, 130, 246, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.24)",
  },
  attachmentAudioTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  attachmentAudioSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  attachmentAudioPlayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  attachmentAudioProgressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    overflow: "hidden",
  },
  attachmentAudioProgressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  attachmentAudioTimeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  attachmentAudioTimeText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "500",
  },
  attachmentFallback: {
    minHeight: 104,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#111827",
  },
  attachmentFallbackText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  attachmentRemoveButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  panelShell: {
    maxHeight: 280,
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "#121826",
  },
  panelSearchWrap: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 14,
  },
  panelSearchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 0,
  },
  panelState: {
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  panelMessage: {
    color: COLORS.subtle,
    fontSize: 13,
    textAlign: "center",
  },
  panelFooter: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  mentionList: {
    maxHeight: 220,
  },
  mentionRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  mentionRowPressed: {
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  mentionAvatarWrap: {
    width: 34,
    height: 34,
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
    backgroundColor: COLORS.panel,
  },
  mentionAvatarFallbackText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
  },
  mentionMeta: {
    flex: 1,
    gap: 2,
  },
  mentionName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
  },
  mentionUsername: {
    color: COLORS.subtle,
    fontSize: 12,
  },
  emojiPicker: {
    height: 260,
    overflow: "hidden",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  actionButton: {
    width: 39,
    height: 39,
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonActive: {
    borderRadius: 12,
    backgroundColor: "rgba(59, 130, 246, 0.10)",
  },
  actionButtonPressed: {
    opacity: 0.7,
  },
  sendWrap: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButton: {
    width: 50,
    height: 50,
    borderRadius: 999,
    borderWidth: 4,
    borderColor: "#121826",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.42,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    elevation: 8,
  },
  sendWrapDisabled: {
    opacity: 0.45,
  },
  sendWrapPressed: {
    opacity: 0.88,
  },
});
