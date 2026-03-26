import { useEffect, useMemo, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Audio,
  InterruptionModeAndroid,
  InterruptionModeIOS,
  ResizeMode,
  Video,
  type AVPlaybackStatus,
  type VideoReadyForDisplayEvent,
} from "expo-av";
import type { StyleProp, ViewStyle } from "react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { ArticleMediaFile } from "./ArticleCard";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type ResolvedMediaFile = ArticleMediaFile & {
  aspectRatio: number;
  isAudio: boolean;
  isImage: boolean;
  isVideo: boolean;
};

type ArticleMediaGalleryProps = {
  isMediaVisible?: boolean;
  mediaFiles: ArticleMediaFile[];
  onMediaPress?: (mediaIndex: number) => void;
};

const GALLERY_GAP = 2;
const MAX_GALLERY_ITEMS = 4;
const DEFAULT_AUDIO_ASPECT_RATIO = 1.4;
const DEFAULT_IMAGE_ASPECT_RATIO = 1;
const DEFAULT_VIDEO_ASPECT_RATIO = 16 / 9;
const MIN_TILE_ASPECT_RATIO = 0.68;
const MAX_TILE_ASPECT_RATIO = 1.8;
const MIN_LAYOUT_ASPECT_RATIO = 0.85;
const MAX_LAYOUT_ASPECT_RATIO = 2.2;
let playbackAudioModeConfigured = false;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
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

function normalizeTileAspectRatio(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return DEFAULT_IMAGE_ASPECT_RATIO;
  }

  return clamp(value, MIN_TILE_ASPECT_RATIO, MAX_TILE_ASPECT_RATIO);
}

function normalizeLayoutAspectRatio(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return DEFAULT_IMAGE_ASPECT_RATIO;
  }

  return clamp(value, MIN_LAYOUT_ASPECT_RATIO, MAX_LAYOUT_ASPECT_RATIO);
}

function getFallbackAspectRatio(mediaFile: ArticleMediaFile) {
  if (isImageMedia(mediaFile.type)) {
    return DEFAULT_IMAGE_ASPECT_RATIO;
  }

  if (isVideoMedia(mediaFile.type)) {
    return DEFAULT_VIDEO_ASPECT_RATIO;
  }

  if (isAudioMedia(mediaFile.type)) {
    return DEFAULT_AUDIO_ASPECT_RATIO;
  }

  return DEFAULT_IMAGE_ASPECT_RATIO;
}

function getRowAspectRatio(mediaFiles: ResolvedMediaFile[]) {
  const aspectRatio = mediaFiles.reduce(
    (total, mediaFile) => total + mediaFile.aspectRatio,
    0,
  );

  return normalizeLayoutAspectRatio(aspectRatio);
}

function getColumnAspectRatio(mediaFiles: ResolvedMediaFile[]) {
  const inverseAspectRatioSum = mediaFiles.reduce(
    (total, mediaFile) => total + 1 / mediaFile.aspectRatio,
    0,
  );

  if (!Number.isFinite(inverseAspectRatioSum) || inverseAspectRatioSum <= 0) {
    return DEFAULT_IMAGE_ASPECT_RATIO;
  }

  return normalizeLayoutAspectRatio(1 / inverseAspectRatioSum);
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

function VideoTile({
  autoPlay,
  mediaFile,
  onAspectRatioResolved,
}: {
  autoPlay: boolean;
  mediaFile: ResolvedMediaFile;
  onAspectRatioResolved?: (mediaFileId: number, aspectRatio: number) => void;
}) {
  const [isMuted, setIsMuted] = useState(autoPlay);
  const [isPlaying, setIsPlaying] = useState(autoPlay);

  useEffect(() => {
    setIsMuted(autoPlay);
    setIsPlaying(autoPlay);
  }, [autoPlay, mediaFile.id]);

  return (
    <View style={styles.mediaTile}>
      <Video
        isLooping={autoPlay}
        isMuted={isMuted}
        resizeMode={ResizeMode.COVER}
        shouldPlay={isPlaying}
        source={{ uri: mediaFile.url }}
        style={styles.mediaImage}
        useNativeControls={false}
        onReadyForDisplay={(event: VideoReadyForDisplayEvent) => {
          const { height, width } = event.naturalSize;

          if (width > 0 && height > 0) {
            onAspectRatioResolved?.(
              mediaFile.id,
              normalizeTileAspectRatio(width / height),
            );
          }
        }}
      />

      <View style={styles.videoControls}>
        <Pressable
          onPress={() => {
            void ensurePlaybackAudioModeAsync();
            setIsPlaying((currentValue) => !currentValue);
          }}
          style={({ pressed }) => [
            styles.mediaControlButton,
            pressed && styles.mediaControlButtonPressed,
          ]}
        >
          <Ionicons
            color={COLORS.white}
            name={isPlaying ? "pause" : "play"}
            size={18}
          />
        </Pressable>

        <Pressable
          onPress={() => {
            void ensurePlaybackAudioModeAsync();
            setIsMuted((currentValue) => !currentValue);
            setIsPlaying(true);
          }}
          style={({ pressed }) => [
            styles.mediaControlButton,
            pressed && styles.mediaControlButtonPressed,
          ]}
        >
          <Ionicons
            color={COLORS.white}
            name={isMuted ? "volume-mute" : "volume-high"}
            size={18}
          />
        </Pressable>
      </View>
    </View>
  );
}

function AudioTilePlayer({
  isVisible,
  mediaFile,
}: {
  isVisible: boolean;
  mediaFile: ResolvedMediaFile;
}) {
  const { t } = useAppLanguage();
  const soundRef = useRef<Audio.Sound | null>(null);
  const [durationMillis, setDurationMillis] = useState(0);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        void soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, [mediaFile.id]);

  useEffect(() => {
    if (isVisible || !soundRef.current) {
      return;
    }

    const pauseAudio = async () => {
      const status = await soundRef.current?.getStatusAsync();

      if (!status || !status.isLoaded || !status.isPlaying) {
        return;
      }

      await soundRef.current?.pauseAsync();
      setIsPlayingAudio(false);
    };

    void pauseAudio();
  }, [isVisible, mediaFile.id]);

  const handlePlaybackStatusUpdate = (status: AVPlaybackStatus) => {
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
          handlePlaybackStatusUpdate,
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
    <View style={[styles.mediaTile, styles.audioPlaceholder]}>
      <View style={styles.audioHeader}>
        <View style={styles.audioLabelGroup}>
          <Ionicons color={COLORS.primary} name="musical-notes" size={20} />
          <View>
            <Text style={styles.audioTitle}>Audio</Text>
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
            pressed && styles.mediaControlButtonPressed,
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

function MediaTile({
  autoPlay = false,
  hiddenCount = 0,
  isVisible = true,
  mediaFile,
  onPress,
  onAspectRatioResolved,
  style,
}: {
  autoPlay?: boolean;
  hiddenCount?: number;
  isVisible?: boolean;
  mediaFile: ResolvedMediaFile;
  onPress?: () => void;
  onAspectRatioResolved?: (mediaFileId: number, aspectRatio: number) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useAppLanguage();
  let mediaContent = null;

  if (mediaFile.isImage) {
    mediaContent = (
      <Image source={{ uri: mediaFile.url }} style={styles.mediaImage} />
    );
  } else if (mediaFile.isVideo) {
    mediaContent = (
      <VideoTile
        autoPlay={autoPlay}
        mediaFile={mediaFile}
        onAspectRatioResolved={onAspectRatioResolved}
      />
    );
  } else if (mediaFile.isAudio) {
    mediaContent = (
      <AudioTilePlayer isVisible={isVisible} mediaFile={mediaFile} />
    );
  } else {
    mediaContent = (
      <View style={styles.videoPlaceholder}>
        <Ionicons color={COLORS.primary} name="document-attach" size={30} />
        <Text style={styles.videoPlaceholderText}>
          {t("common_preview_not_supported")}
        </Text>
      </View>
    );
  }

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.mediaTile,
          style,
          pressed && styles.mediaTilePressed,
        ]}
      >
        {mediaContent}

        {hiddenCount > 0 ? (
          <View style={styles.mediaOverlay}>
            <Text style={styles.mediaOverlayText}>+{hiddenCount}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  }

  return (
    <View style={[styles.mediaTile, style]}>
      {mediaContent}

      {hiddenCount > 0 ? (
        <View style={styles.mediaOverlay}>
          <Text style={styles.mediaOverlayText}>+{hiddenCount}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function ArticleMediaGallery({
  isMediaVisible = true,
  mediaFiles,
  onMediaPress,
}: ArticleMediaGalleryProps) {
  const sortedMediaFiles = useMemo(
    () =>
      [...mediaFiles].sort((left, right) => left.sortOrder - right.sortOrder),
    [mediaFiles],
  );
  const mediaSignature = sortedMediaFiles
    .map((mediaFile) => `${mediaFile.id}:${mediaFile.url}:${mediaFile.type}`)
    .join("|");
  const [resolvedAspectRatios, setResolvedAspectRatios] = useState<
    Record<number, number>
  >({});

  useEffect(() => {
    let isCancelled = false;
    const initialAspectRatios = Object.fromEntries(
      sortedMediaFiles
        .filter((mediaFile) => !isImageMedia(mediaFile.type))
        .map((mediaFile) => [mediaFile.id, getFallbackAspectRatio(mediaFile)]),
    );

    setResolvedAspectRatios(initialAspectRatios);

    sortedMediaFiles.forEach((mediaFile) => {
      if (!isImageMedia(mediaFile.type)) {
        return;
      }

      Image.getSize(
        mediaFile.url,
        (width, height) => {
          if (isCancelled) {
            return;
          }

          setResolvedAspectRatios((currentAspectRatios) => ({
            ...currentAspectRatios,
            [mediaFile.id]: normalizeTileAspectRatio(width / height),
          }));
        },
        () => {
          if (isCancelled) {
            return;
          }

          setResolvedAspectRatios((currentAspectRatios) => ({
            ...currentAspectRatios,
            [mediaFile.id]: getFallbackAspectRatio(mediaFile),
          }));
        },
      );
    });

    return () => {
      isCancelled = true;
    };
  }, [mediaSignature, sortedMediaFiles]);

  const resolvedMediaFiles = useMemo<ResolvedMediaFile[]>(
    () =>
      sortedMediaFiles.map((mediaFile) => ({
        ...mediaFile,
        aspectRatio: normalizeTileAspectRatio(
          resolvedAspectRatios[mediaFile.id] ??
            getFallbackAspectRatio(mediaFile),
        ),
        isAudio: isAudioMedia(mediaFile.type),
        isImage: isImageMedia(mediaFile.type),
        isVideo: isVideoMedia(mediaFile.type),
      })),
    [resolvedAspectRatios, sortedMediaFiles],
  );

  const visibleMediaFiles = resolvedMediaFiles.slice(0, MAX_GALLERY_ITEMS);
  const hiddenCount = Math.max(
    resolvedMediaFiles.length - visibleMediaFiles.length,
    0,
  );
  const autoPlayMediaId = isMediaVisible
    ? resolvedMediaFiles.find(
        (mediaFile) => mediaFile.isVideo && mediaFile.sortOrder === 1,
      )?.id
    : undefined;

  const renderMediaTile = (
    mediaFile: ResolvedMediaFile,
    style?: StyleProp<ViewStyle>,
    tileHiddenCount = 0,
    mediaIndex = 0,
  ) => (
    <MediaTile
      autoPlay={mediaFile.id === autoPlayMediaId}
      hiddenCount={tileHiddenCount}
      isVisible={isMediaVisible}
      key={mediaFile.id}
      mediaFile={mediaFile}
      onPress={
        onMediaPress
          ? () => {
              onMediaPress(mediaIndex);
            }
          : undefined
      }
      style={style}
      onAspectRatioResolved={(mediaFileId, aspectRatio) => {
        setResolvedAspectRatios((currentAspectRatios) =>
          currentAspectRatios[mediaFileId] === aspectRatio
            ? currentAspectRatios
            : {
                ...currentAspectRatios,
                [mediaFileId]: aspectRatio,
              },
        );
      }}
    />
  );

  if (visibleMediaFiles.length === 0) {
    return null;
  }

  if (visibleMediaFiles.length === 1) {
    const [singleMediaFile] = visibleMediaFiles;

    if (singleMediaFile.isAudio) {
      return (
        <View style={[styles.mediaFrame, styles.singleAudioFrame]}>
          {renderMediaTile(singleMediaFile, styles.singleAudioTile, 0, 0)}
        </View>
      );
    }

    return (
      <View
        style={[
          styles.mediaFrame,
          {
            aspectRatio: normalizeLayoutAspectRatio(
              singleMediaFile.aspectRatio,
            ),
          },
        ]}
      >
        {renderMediaTile(singleMediaFile, undefined, 0, 0)}
      </View>
    );
  }

  if (visibleMediaFiles.length === 2) {
    const bothLandscape = visibleMediaFiles.every(
      (mediaFile) => mediaFile.aspectRatio > 1.15,
    );

    if (bothLandscape) {
      return (
        <View
          style={[
            styles.mediaFrame,
            { aspectRatio: getColumnAspectRatio(visibleMediaFiles) },
          ]}
        >
          <View style={styles.mediaColumn}>
            {visibleMediaFiles.map((mediaFile, index) =>
              renderMediaTile(
                mediaFile,
                { flex: 1 / mediaFile.aspectRatio },
                0,
                index,
              ),
            )}
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.mediaFrame,
          { aspectRatio: getRowAspectRatio(visibleMediaFiles) },
        ]}
      >
        <View style={styles.mediaRow}>
          {visibleMediaFiles.map((mediaFile, index) =>
            renderMediaTile(
              mediaFile,
              { flex: mediaFile.aspectRatio },
              0,
              index,
            ),
          )}
        </View>
      </View>
    );
  }

  if (visibleMediaFiles.length === 3) {
    const [firstMediaFile, secondMediaFile, thirdMediaFile] = visibleMediaFiles;
    const shouldUseFeaturedLeftLayout =
      firstMediaFile.aspectRatio < 0.95 &&
      secondMediaFile.aspectRatio < 1.3 &&
      thirdMediaFile.aspectRatio < 1.3;

    if (shouldUseFeaturedLeftLayout) {
      const rightColumnAspectRatio = getColumnAspectRatio([
        secondMediaFile,
        thirdMediaFile,
      ]);

      return (
        <View
          style={[
            styles.mediaFrame,
            {
              aspectRatio: normalizeLayoutAspectRatio(
                firstMediaFile.aspectRatio + rightColumnAspectRatio,
              ),
            },
          ]}
        >
          <View style={styles.mediaRow}>
            {renderMediaTile(
              firstMediaFile,
              {
                flex: firstMediaFile.aspectRatio,
              },
              0,
              0,
            )}

            <View
              style={[styles.mediaColumn, { flex: rightColumnAspectRatio }]}
            >
              {renderMediaTile(
                secondMediaFile,
                {
                  flex: 1 / secondMediaFile.aspectRatio,
                },
                0,
                1,
              )}
              {renderMediaTile(
                thirdMediaFile,
                {
                  flex: 1 / thirdMediaFile.aspectRatio,
                },
                0,
                2,
              )}
            </View>
          </View>
        </View>
      );
    }

    const bottomRowAspectRatio = getRowAspectRatio([
      secondMediaFile,
      thirdMediaFile,
    ]);
    const topHeightFlex = 1 / firstMediaFile.aspectRatio;
    const bottomHeightFlex = 1 / bottomRowAspectRatio;

    return (
      <View
        style={[
          styles.mediaFrame,
          {
            aspectRatio: normalizeLayoutAspectRatio(
              1 / (topHeightFlex + bottomHeightFlex),
            ),
          },
        ]}
      >
        <View style={styles.mediaColumn}>
          {renderMediaTile(firstMediaFile, { flex: topHeightFlex }, 0, 0)}

          <View style={[styles.mediaRow, { flex: bottomHeightFlex }]}>
            {renderMediaTile(
              secondMediaFile,
              {
                flex: secondMediaFile.aspectRatio,
              },
              0,
              1,
            )}
            {renderMediaTile(
              thirdMediaFile,
              {
                flex: thirdMediaFile.aspectRatio,
              },
              0,
              2,
            )}
          </View>
        </View>
      </View>
    );
  }

  const [firstMediaFile, secondMediaFile, thirdMediaFile, fourthMediaFile] =
    visibleMediaFiles;
  const firstRowMediaFiles = [firstMediaFile, secondMediaFile];
  const secondRowMediaFiles = [thirdMediaFile, fourthMediaFile];
  const firstRowAspectRatio = getRowAspectRatio(firstRowMediaFiles);
  const secondRowAspectRatio = getRowAspectRatio(secondRowMediaFiles);

  return (
    <View
      style={[
        styles.mediaFrame,
        {
          aspectRatio: normalizeLayoutAspectRatio(
            1 / (1 / firstRowAspectRatio + 1 / secondRowAspectRatio),
          ),
        },
      ]}
    >
      <View style={styles.mediaColumn}>
        <View style={[styles.mediaRow, { flex: 1 / firstRowAspectRatio }]}>
          {renderMediaTile(
            firstMediaFile,
            {
              flex: firstMediaFile.aspectRatio,
            },
            0,
            0,
          )}
          {renderMediaTile(
            secondMediaFile,
            {
              flex: secondMediaFile.aspectRatio,
            },
            0,
            1,
          )}
        </View>

        <View style={[styles.mediaRow, { flex: 1 / secondRowAspectRatio }]}>
          {renderMediaTile(
            thirdMediaFile,
            {
              flex: thirdMediaFile.aspectRatio,
            },
            0,
            2,
          )}
          {renderMediaTile(
            fourthMediaFile,
            { flex: fourthMediaFile.aspectRatio },
            hiddenCount,
            3,
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mediaFrame: {
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2D3748",
    backgroundColor: "#0B1220",
    padding: GALLERY_GAP,
  },
  mediaRow: {
    flex: 1,
    flexDirection: "row",
    gap: GALLERY_GAP,
  },
  mediaColumn: {
    flex: 1,
    gap: GALLERY_GAP,
  },
  mediaTile: {
    overflow: "hidden",
    borderRadius: 20,
    backgroundColor: "#1E293B",
  },
  mediaTilePressed: {
    opacity: 0.96,
  },
  mediaImage: {
    width: "100%",
    height: "100%",
  },
  videoControls: {
    position: "absolute",
    right: 12,
    bottom: 12,
    flexDirection: "row",
    gap: 8,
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
  mediaControlButtonPressed: {
    opacity: 0.78,
  },
  videoPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#091321",
  },
  audioPlaceholder: {
    flex: 1,
    justifyContent: "space-between",
    backgroundColor: "#111827",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  singleAudioFrame: {
    minHeight: 128,
  },
  singleAudioTile: {
    flex: 1,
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
  audioTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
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
  videoPlaceholderText: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  mediaOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 35, 0.62)",
  },
  mediaOverlayText: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: "700",
  },
});
