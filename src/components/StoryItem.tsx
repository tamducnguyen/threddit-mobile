import { useEffect, useId, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ResizeMode, Video } from "expo-av";
import type { StyleProp, ViewStyle } from "react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import * as VideoThumbnails from "expo-video-thumbnails";
import { useAppLanguage } from "../i18n";
import { formatRelativeTime } from "../utils/format-time";
import { COLORS } from "../theme";
import type { ArticleMediaFile } from "./ArticleCard";

export type StoryUser = {
  avatarUrl: string;
  displayName: string;
  username: string;
};

type StoryItemProps = {
  active?: boolean;
  createdAt: string;
  mediaFiles?: ArticleMediaFile[];
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  text?: string | null;
  user: StoryUser;
};

function getInitials(value: string) {
  const words = value.split(/[_\s-]+/).filter(Boolean);

  return words
    .slice(0, 2)
    .map((item) => item[0]?.toUpperCase() ?? "")
    .join("");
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

export function StoryItem({
  active = true,
  createdAt,
  mediaFiles = [],
  onPress,
  style,
  text,
  user,
}: StoryItemProps) {
  const { t } = useAppLanguage();
  const initials = getInitials(user.displayName);
  const primaryMedia = mediaFiles[0];
  const mediaType = primaryMedia?.type?.toLowerCase() ?? "";
  const isImage = primaryMedia ? isImageMedia(mediaType) : false;
  const isVideo = primaryMedia ? isVideoMedia(mediaType) : false;
  const isAudio = primaryMedia ? isAudioMedia(mediaType) : false;
  const trimmedText = typeof text === "string" ? text.trim() : "";
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const backgroundUri = isImage ? (primaryMedia?.url ?? null) : previewUri;
  const overlayGradientId = useId().replace(/[:]/g, "-");
  const shouldRenderImage = Boolean(isImage && primaryMedia);
  const shouldRenderPreview = Boolean(!isImage && backgroundUri);
  const shouldRenderVideoFallback = Boolean(
    primaryMedia && isVideo && !backgroundUri,
  );

  useEffect(() => {
    let isCancelled = false;

    const resolvePreviewUri = async () => {
      if (!primaryMedia || isImage || !isVideo) {
        setPreviewUri(null);
        return;
      }

      for (const time of [1000, 0]) {
        try {
          const { uri } = await VideoThumbnails.getThumbnailAsync(
            primaryMedia.url,
            { time },
          );

          if (!isCancelled) {
            setPreviewUri(uri);
          }
          return;
        } catch {
          continue;
        }
      }

      if (!isCancelled) {
        setPreviewUri(null);
      }
    };

    void resolvePreviewUri();

    return () => {
      isCancelled = true;
    };
  }, [isImage, isVideo, primaryMedia]);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        style,
        pressed && styles.cardPressed,
      ]}
    >
      {shouldRenderImage ? (
        <Image source={{ uri: primaryMedia.url }} style={styles.mediaLayer} />
      ) : null}

      {shouldRenderPreview ? (
        <Image
          source={{ uri: backgroundUri ?? undefined }}
          style={styles.mediaLayer}
        />
      ) : null}

      {isAudio ? (
        <View style={[styles.mediaLayer, styles.audioSurface]}>
          <View style={styles.audioIconWrap}>
            <Ionicons color={COLORS.primary} name="musical-notes" size={22} />
          </View>
          <Text style={styles.audioLabel}>{t("common_audio")}</Text>
        </View>
      ) : null}

      {shouldRenderVideoFallback ? (
        <Video
          isLooping
          isMuted
          resizeMode={ResizeMode.COVER}
          shouldPlay
          source={{ uri: primaryMedia.url }}
          style={styles.mediaLayer}
          useNativeControls={false}
        />
      ) : null}

      <Svg
        height="100%"
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        width="100%"
      >
        <Defs>
          <LinearGradient id={overlayGradientId} x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.5} />
            <Stop offset="0.5" stopColor="#000000" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.7} />
          </LinearGradient>
        </Defs>
        <Rect fill={`url(#${overlayGradientId})`} height="100%" width="100%" />
      </Svg>

      {isVideo ? (
        <View style={styles.mediaTypeBadge}>
          <Ionicons color={COLORS.white} name="play" size={12} />
        </View>
      ) : null}

      {isAudio ? (
        <View style={styles.mediaTypeBadge}>
          <Ionicons color={COLORS.white} name="musical-notes" size={12} />
        </View>
      ) : null}

      <View style={styles.content}>
        <View style={[styles.avatarRing, active && styles.avatarRingActive]}>
          {user.avatarUrl ? (
            <Image
              source={{ uri: user.avatarUrl }}
              style={styles.avatarImage}
            />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarFallbackText}>{initials}</Text>
            </View>
          )}
        </View>

        <View style={styles.bottomBlock}>
          {trimmedText ? (
            <Text numberOfLines={3} style={styles.storyText}>
              {trimmedText}
            </Text>
          ) : null}

          <View style={styles.metaBlock}>
            <Text numberOfLines={1} style={styles.displayName}>
              {user.displayName}
            </Text>
            <Text numberOfLines={1} style={styles.timeLabel}>
              {formatRelativeTime(createdAt, t)}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 110,
    aspectRatio: 9 / 16,
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2D3748",
    backgroundColor: COLORS.panelAlt,
  },
  cardPressed: {
    opacity: 0.88,
  },
  mediaLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  audioSurface: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#111827",
    paddingHorizontal: 10,
  },
  audioIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(59, 130, 246, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.24)",
  },
  audioLabel: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  mediaTypeBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    minWidth: 24,
    height: 24,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  content: {
    flex: 1,
    justifyContent: "space-between",
  },
  avatarRing: {
    width: 28,
    height: 28,
    marginTop: 8,
    marginLeft: 8,
    padding: 2,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "transparent",
    shadowColor: COLORS.black,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 3,
  },
  avatarRingActive: {
    borderColor: COLORS.primary,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
  },
  avatarFallback: {
    flex: 1,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panel,
  },
  avatarFallbackText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "700",
  },
  bottomBlock: {
    paddingHorizontal: 8,
    paddingBottom: 8,
    gap: 8,
  },
  storyText: {
    color: COLORS.white,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.28)",
    textShadowRadius: 6,
  },
  metaBlock: {
    gap: 2,
  },
  displayName: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  timeLabel: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 10,
  },
});
